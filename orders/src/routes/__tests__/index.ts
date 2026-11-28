import mongoose from "mongoose";
import request from "supertest";
import { app } from "../../app";
import { signin } from "../../test/setup";
import { TicketModel } from "../../models/tickets";
import { OrderModel } from "../../models/orders";
import { OrderStatus } from "@ashraf.tickets/common";
import { natsWrapper } from "../../nats-wrapper";
const createTicket = ({ title, price }: { title: string; price: number }) =>
  TicketModel.create({ title, price });

describe("POST /api/orders/", () => {
  it("returns 404 if the ticket does not exist", async () => {
    const ticketId = new mongoose.Types.ObjectId().toHexString();
    await request(app)
      .post("/api/orders")
      .set("Cookie", signin())
      .send({ ticketId })
      .expect(404);
  });
  it("returns 400 if the ticket is already reserved", async () => {
    const ticket = await TicketModel.create({ title: "concert", price: 20 });
    await OrderModel.create({
      ticket: ticket._id,
      userId: "someoneelse",
      status: OrderStatus.Created,
      expiresAt: new Date(),
    });

    await request(app)
      .post("/api/orders")
      .set("Cookie", signin())
      .send({ ticketId: ticket.id })
      .expect(400);
  });
  it("reserves a ticket", async () => {
    const ticket = await TicketModel.create({ title: "concert", price: 20 });

    const res = await request(app)
      .post("/api/orders")
      .set("Cookie", signin())
      .send({ ticketId: ticket.id })
      .expect(201);

    const publishMock = natsWrapper.client.publish as jest.Mock;
    const [subject, json] = publishMock.mock.calls[0];
    const data = JSON.parse(json);

    expect(subject).toEqual("order:created");
    expect(data.ticket.id).toEqual(ticket.id);
    expect(data.ticket.price).toEqual(20);
    
    expect(res.body.status).toEqual(OrderStatus.Created);
    expect(res.body.ticket.id).toEqual(ticket.id);
    expect(await OrderModel.countDocuments()).toEqual(1);
    expect(natsWrapper.client.publish).toHaveBeenCalled();
  });
  it("reserves a ticket when it has an order but cancelled", async () => {
    const ticket = await TicketModel.create({ title: "concert", price: 20 });
    const order = await OrderModel.create({
      ticket: ticket.id,
      status: OrderStatus.Cancelled,
      expiresAt: new Date(),
      userId: "anyone",
    });
    const res = await request(app)
      .post("/api/orders")
      .set("Cookie", signin())
      .send({ ticketId: ticket.id })
      .expect(201);

    expect(res.body.status).toEqual(OrderStatus.Created);
    expect(res.body.ticket.id).toEqual(ticket.id);
    expect(await OrderModel.countDocuments()).toEqual(2);
  });
});

describe("GET /api/orders", () => {
  it("fetches orders for a particular user", async () => {
    const t1 = await createTicket({ title: "Concert A", price: 48 });
    const t2 = await createTicket({ title: "Concert B", price: 100.5 });
    const t3 = await createTicket({ title: "Concert C", price: 85 });

    const userOne = signin();
    const userTwo = signin();

    await request(app)
      .post("/api/orders")
      .set("Cookie", userOne)
      .send({ ticketId: t1.id })
      .expect(201);

    const { body: orderOne } = await request(app)
      .post("/api/orders")
      .set("Cookie", userTwo)
      .send({ ticketId: t2.id })
      .expect(201);

    const { body: orderTwo } = await request(app)
      .post("/api/orders")
      .set("Cookie", userTwo)
      .send({ ticketId: t3.id })
      .expect(201);

    const res = await request(app)
      .get("/api/orders")
      .set("Cookie", userTwo)
      .expect(200);

    expect(res.body.length).toEqual(2);
    expect(res.body[0].id).toEqual(orderOne.id);
    expect(res.body[1].id).toEqual(orderTwo.id);
    expect(res.body[0].ticket.id).toEqual(t2.id);
    expect(res.body[1].ticket.id).toEqual(t3.id);
  });
});

describe("GET /api/orders/orderId", () => {
  it("fetches the order", async () => {
    const ticket = await createTicket({ price: 48.8, title: "concert" });
    const user = signin();
    const { body: order } = await request(app)
      .post("/api/orders")
      .set("Cookie", user)
      .send({ ticketId: ticket.id })
      .expect(201);

    const { body } = await request(app)
      .get(`/api/orders/${order.id}`)
      .set("Cookie", user)
      .expect(200);
    expect(body.id).toEqual(order.id);
  });

  it("returns an error if one user tries to fetch another user's order", async () => {
    const ticket = await createTicket({ price: 48.8, title: "concert" });
    const { body: order } = await request(app)
      .post("/api/orders")
      .set("Cookie", signin())
      .send({ ticketId: ticket.id })
      .expect(201);

    await request(app)
      .get(`/api/orders/${order.id}`)
      .set("Cookie", signin())
      .expect(401);
  });
});

describe("DELETE /api/orders/orderId", () => {
  it("marks an order as cancelled", async () => {
    const ticket = await TicketModel.create({ title: "concert", price: 20 });
    const user = signin();

    const { body: order } = await request(app)
      .post("/api/orders")
      .set("Cookie", user)
      .send({ ticketId: ticket.id })
      .expect(201);

    await request(app)
      .delete(`/api/orders/${order.id}`)
      .set("Cookie", user)
      .expect(204);

    const updated = await OrderModel.findById(order.id);
    expect(updated!.status).toEqual(OrderStatus.Cancelled);
  });
  it("emits an order cancelled event", async () => {
    const ticket = await TicketModel.create({ title: "concert", price: 20 });
    const user = signin();

    const { body: order } = await request(app)
      .post("/api/orders")
      .set("Cookie", user)
      .send({ ticketId: ticket.id })
      .expect(201);

    await request(app)
      .delete(`/api/orders/${order.id}`)
      .set("Cookie", user)
      .expect(204);

    expect(natsWrapper.client.publish).toHaveBeenCalledTimes(2);
    expect(natsWrapper.client.publish).toHaveBeenLastCalledWith(
      "order:cancelled",
      expect.any(String),
      expect.any(Function),
    );
  });
});
