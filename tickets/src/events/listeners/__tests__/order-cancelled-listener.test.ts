import mongoose from "mongoose";
import { Message } from "node-nats-streaming";
import { OrderCancelledEvent } from "@ashraf.tickets/common";
import { OrderCancelledListener } from "../order-cancelled-listener";
import { natsWrapper } from "../../../nats-wrapper";
import { TicketModel } from "../../../models/ticket";

jest.mock("../../../nats-wrapper");

const setup = async () => {
  const listener = new OrderCancelledListener(natsWrapper.client);
  const orderId = new mongoose.Types.ObjectId().toHexString();

  const ticket = await TicketModel.create({
    title: "concert",
    price: 20,
    userId: "asdf",
  });
  ticket.set({ orderId });
  await ticket.save();

  const data: OrderCancelledEvent["data"] = {
    id: orderId,
    version: 1,
    ticket: { id: ticket.id },
  };

  const msg = { ack: jest.fn() } as unknown as Message;

  return { listener, ticket, data, msg, orderId };
};

it("unlocks the ticket, publishes an event, and acks the message", async () => {
  const { listener, ticket, data, msg } = await setup();
  await listener.onMessage(data, msg);

  const updated = await TicketModel.findById(ticket.id);
  expect(updated!.orderId).not.toBeDefined();
  expect(msg.ack).toHaveBeenCalled();

  const publishMock = natsWrapper.client.publish as jest.Mock;
  const [subject, json] = publishMock.mock.calls[0];
  expect(subject).toEqual("ticket:updated");
  expect(JSON.parse(json).orderId).toBeUndefined();
});

it("ignores a cancel for a different order than the one holding the ticket", async () => {
  const { listener, ticket, data, msg, orderId } = await setup();
  data.id = new mongoose.Types.ObjectId().toHexString();

  await listener.onMessage(data, msg);

  const updated = await TicketModel.findById(ticket.id);
  expect(updated!.orderId).toEqual(orderId);
  expect(natsWrapper.client.publish).not.toHaveBeenCalled();
  expect(msg.ack).toHaveBeenCalled();
});
