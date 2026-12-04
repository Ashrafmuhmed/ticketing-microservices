import request from "supertest";
import { signin } from "../../test/setup";
import { app } from "../../app";
import { natsWrapper } from "../../nats-wrapper";
import mongoose from "mongoose";
import { OrderModel } from "../../models/order";
import { OrderStatus } from "@ashraf.tickets/common";
import { stripe } from "../../stripe";
import { PaymentModel } from "../../models/payments";
jest.mock("../../nats-wrapper");

it("returns a 404 when purchasing an order that does not exist", async () => {
  await request(app)
    .post("/api/payments")
    .set("Cookie", signin())
    .send({
      token: "asldkfj",
      orderId: new mongoose.Types.ObjectId().toHexString(),
    })
    .expect(404);
});

it("returns a 401 when purchasing an order that doesnt belong to the user", async () => {
  const order = await OrderModel.create({
    _id: new mongoose.Types.ObjectId().toHexString(),
    userId: new mongoose.Types.ObjectId().toHexString(),
    price: 20,
    status: OrderStatus.Created,
  });
  await request(app)
    .post("/api/payments")
    .set("Cookie", signin())
    .send({ token: "asldkfj", orderId: order.id })
    .expect(401);
});

it("returns a 400 when purchasing a cancelled order", async () => {
  const userId = new mongoose.Types.ObjectId().toHexString();
  const order = await OrderModel.create({
    _id: new mongoose.Types.ObjectId().toHexString(),
    userId,
    price: 20,
    status: OrderStatus.Cancelled,
  });
  await request(app)
    .post("/api/payments")
    .set("Cookie", signin(userId))
    .send({ token: "asldkfj", orderId: order.id })
    .expect(400);
});

it("returns a 201 with valid inputs", async () => {
  const userId = new mongoose.Types.ObjectId().toHexString();
  const order = await OrderModel.create({
    _id: new mongoose.Types.ObjectId().toHexString(),
    userId,
    price: 20,
    status: OrderStatus.Created,
  });

  await request(app)
    .post("/api/payments")
    .set("Cookie", signin(userId))
    .send({ token: "pm_card_visa", orderId: order.id })
    .expect(201);

  const options = (stripe.paymentIntents.create as jest.Mock).mock.calls[0][0];
  expect(options.payment_method).toEqual("pm_card_visa");
  expect(options.amount).toEqual(20 * 100);
  expect(options.currency).toEqual("usd");
  expect(options.confirm).toEqual(true);

  const payment = await PaymentModel.findOne({ orderId: order.id });
  expect(payment).not.toBeNull();
});

it("returns a 400 if the payment needs more action", async () => {
  (stripe.paymentIntents.create as jest.Mock).mockResolvedValueOnce({
    id: "pi_test",
    status: "requires_action",
  });

  const userId = new mongoose.Types.ObjectId().toHexString();
  const order = await OrderModel.create({
    _id: new mongoose.Types.ObjectId().toHexString(),
    userId,
    price: 20,
    status: OrderStatus.Created,
  });

  await request(app)
    .post("/api/payments")
    .set("Cookie", signin(userId))
    .send({ token: "pm_card_visa", orderId: order.id })
    .expect(400);
});

it("saves a payment and publishes a payment:created event", async () => {
  const userId = new mongoose.Types.ObjectId().toHexString();
  const order = await OrderModel.create({
    _id: new mongoose.Types.ObjectId().toHexString(),
    userId,
    price: 20,
    status: OrderStatus.Created,
  });

  const res = await request(app)
    .post("/api/payments")
    .set("Cookie", signin(userId))
    .send({ token: "pm_card_visa", orderId: order.id })
    .expect(201);

  const payment = await PaymentModel.findOne({ orderId: order.id });
  expect(payment!.stripeId).toEqual("pi_test");
  expect(res.body.id).toEqual(payment!.id);

  const publishMock = natsWrapper.client.publish as jest.Mock;
  const [subject, json] = publishMock.mock.calls[0];
  const data = JSON.parse(json);
  expect(subject).toEqual("payment:created");
  expect(data.orderId).toEqual(order.id);
  expect(data.stripeId).toEqual("pi_test");
  expect(data.id).toEqual(payment!.id);
});

it("returns a 400 and saves nothing if the card is declined", async () => {
  (stripe.paymentIntents.create as jest.Mock).mockRejectedValueOnce(
    new Error("Your card was declined."),
  );
  const userId = new mongoose.Types.ObjectId().toHexString();
  const order = await OrderModel.create({
    _id: new mongoose.Types.ObjectId().toHexString(),
    userId,
    price: 20,
    status: OrderStatus.Created,
  });

  await request(app)
    .post("/api/payments")
    .set("Cookie", signin(userId))
    .send({ token: "pm_card_chargeDeclined", orderId: order.id })
    .expect(400);

  expect(await PaymentModel.countDocuments()).toEqual(0);
  expect(natsWrapper.client.publish).not.toHaveBeenCalled();
});

it("returns a 400 when the order is already paid", async () => {
  const userId = new mongoose.Types.ObjectId().toHexString();
  const order = await OrderModel.create({
    _id: new mongoose.Types.ObjectId().toHexString(),
    userId,
    price: 20,
    status: OrderStatus.Complete,
  });

  await request(app)
    .post("/api/payments")
    .set("Cookie", signin(userId))
    .send({ token: "pm_card_visa", orderId: order.id })
    .expect(400);

  expect(stripe.paymentIntents.create).not.toHaveBeenCalled();
});
