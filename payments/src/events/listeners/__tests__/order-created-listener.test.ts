import { OrderCreatedEvent, OrderStatus } from "@ashraf.tickets/common";
import { natsWrapper } from "../../../nats-wrapper";
import { OrderCreatedListener } from "../order-created-listener";
import mongoose from "mongoose";
import { Message } from "node-nats-streaming";
import { OrderModel } from "../../../models/order";
jest.mock("../../../nats-wrapper");

const setup = () => {
  const listener = new OrderCreatedListener(natsWrapper.client as any);

  const data: OrderCreatedEvent["data"] = {
    id: new mongoose.Types.ObjectId().toHexString(),
    version: 0,
    expiresAt: new Date().toISOString(),
    userId: "alskdjf",
    status: OrderStatus.Created,
    ticket: { id: "alskdfj", price: 10 },
  };

  const msg = { ack: jest.fn() } as unknown as Message;
  return { listener, data, msg };
};

it("replicates the order info", async () => {
  const { listener, data, msg } = setup();
  await listener.onMessage(data, msg);

  const order = await OrderModel.findById(data.id);
  expect(order!.price).toEqual(data.ticket.price);
});

it("acks the message", async () => {
  const { listener, data, msg } = setup();
  await listener.onMessage(data, msg);
  expect(msg.ack).toHaveBeenCalled();
});
