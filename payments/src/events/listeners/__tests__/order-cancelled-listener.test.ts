import mongoose from "mongoose";
import { Message } from "node-nats-streaming";
import { OrderCancelledEvent, OrderStatus } from "@ashraf.tickets/common";
import { OrderCancelledListener } from "../order-cancelled-listener";
import { natsWrapper } from "../../../nats-wrapper";
import { OrderModel } from "../../../models/order";

jest.mock("../../../nats-wrapper");
const setup = async () => {
  const listener = new OrderCancelledListener(natsWrapper.client as any);
  const orderId = new mongoose.Types.ObjectId().toHexString();
  await OrderModel.updateOne(
    { _id: orderId },
    {
      $setOnInsert: {
        price: 10,
        status: OrderStatus.Created,
        userId: "Id",
        version: 0,
      },
    },
    { upsert: true },
  );
  const order = await OrderModel.findById(orderId);
  const data: OrderCancelledEvent["data"] = {
    id: order!.id,
    version: 1,
    ticket: { id: "asldkfj" },
  };

  const msg = { ack: jest.fn() } as unknown as Message;
  return { listener, order, data, msg };
};

it("updates the status of the order", async () => {
  const { listener, order, data, msg } = await setup();
  await listener.onMessage(data, msg);

  const updated = await OrderModel.findById(order!.id);
  expect(updated!.status).toEqual(OrderStatus.Cancelled);
});

it("acks the message", async () => {
  const { listener, data, msg } = await setup();
  await listener.onMessage(data, msg);
  expect(msg.ack).toHaveBeenCalled();
});
