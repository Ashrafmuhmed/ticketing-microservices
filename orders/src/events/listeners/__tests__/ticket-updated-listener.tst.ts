import mongoose from "mongoose";
import { natsWrapper } from "../../../__mocks__/nats-wrapper";
import { TicketModel } from "../../../models/tickets";
import { TicketUpdatedListener } from "../ticket-updated-listener";
import { TicketUpdatedEvent } from "@ashraf.tickets/common";
import { Message } from "node-nats-streaming";

const setup = async () => {
  const listener = new TicketUpdatedListener(natsWrapper.client as any);

  const ticket = await TicketModel.create({
    _id: new mongoose.Types.ObjectId().toHexString(),
    title: "concert",
    price: 20,
  });

  const data: TicketUpdatedEvent["data"] = {
    id: ticket.id,
    version: ticket.get("version") + 1,
    title: "new concert",
    price: 999,
    userId: "abc",
  };

  const msg = { ack: jest.fn() } as unknown as Message;
  return { listener, data, msg, ticket };
};

it("finds, updates, and saves a ticket", async () => {
  const { listener, data, msg, ticket } = await setup();
  await listener.onMessage(data, msg);

  const updated = await TicketModel.findById(ticket.id);
  expect(updated!.title).toEqual(data.title);
  expect(updated!.price).toEqual(data.price);
  expect(updated!.get("version")).toEqual(data.version);
});

it("acks the message", async () => {
  const { listener, data, msg } = await setup();
  await listener.onMessage(data, msg);
  expect(msg.ack).toHaveBeenCalled();
});

it("acks a duplicate event without changing anything", async () => {
  const { listener, data, msg, ticket } = await setup();
  await listener.onMessage(data, msg);
  const msg2 = { ack: jest.fn() } as unknown as Message;
  await listener.onMessage(data, msg2);

  expect(msg2.ack).toHaveBeenCalled();
  expect((await TicketModel.findById(ticket.id))!.get("version")).toEqual(
    data.version,
  );
});

it("does not ack if the event has a skipped version number", async () => {
  const { listener, data, msg } = await setup();
  data.version = 10; 
  await expect(listener.onMessage(data, msg)).rejects.toThrow();
  expect(msg.ack).not.toHaveBeenCalled();
});
