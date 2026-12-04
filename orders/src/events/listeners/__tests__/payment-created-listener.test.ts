import mongoose from "mongoose";
import { Message } from "node-nats-streaming";
import { OrderStatus, PaymentCreatedEvent } from "@ashraf.tickets/common";
import { PaymentCreatedListener } from "../payment-created-listener";
import { natsWrapper } from "../../../nats-wrapper";
import { OrderModel } from "../../../models/orders";
import { TicketModel } from "../../../models/tickets";

const setup = async (status: OrderStatus = OrderStatus.Created) => {
  const listener = new PaymentCreatedListener(natsWrapper.client);

  const ticket = await TicketModel.create({
    _id: new mongoose.Types.ObjectId().toHexString(),
    title: "concert",
    price: 20,
  });
  const order = await OrderModel.create({
    userId: "user1",
    status,
    expiresAt: new Date(),
    ticket: ticket._id,
  });

  const data: PaymentCreatedEvent["data"] = {
    id: new mongoose.Types.ObjectId().toHexString(),
    orderId: order.id,
    stripeId: "pi_test",
  };

  const msg = { ack: jest.fn() } as unknown as Message;
  return { listener, order, data, msg };
};

it("marks the order as complete", async () => {
  const { listener, order, data, msg } = await setup();
  await listener.onMessage(data, msg);

  const updated = await OrderModel.findById(order.id);
  expect(updated!.status).toEqual(OrderStatus.Complete);
});

it("acks the message", async () => {
  const { listener, data, msg } = await setup();
  await listener.onMessage(data, msg);
  expect(msg.ack).toHaveBeenCalled();
});

it("acks without changes if the order is already complete", async () => {
  const { listener, order, data, msg } = await setup(OrderStatus.Complete);
  await listener.onMessage(data, msg);

  const updated = await OrderModel.findById(order.id);
  expect(updated!.get("version")).toEqual(order.get("version"));
  expect(msg.ack).toHaveBeenCalled();
});

it("does not ack if the order does not exist", async () => {
  const { listener, data, msg } = await setup();
  data.orderId = new mongoose.Types.ObjectId().toHexString();

  await expect(listener.onMessage(data, msg)).rejects.toThrow();
  expect(msg.ack).not.toHaveBeenCalled();
});
