import mongoose from "mongoose";
import { Message } from "node-nats-streaming";
import { OrderCreatedEvent, OrderStatus } from "@ashraf.tickets/common";
import { OrderCreatedListener } from "../order-created-listener";
import { natsWrapper } from "../../../nats-wrapper";
import { TicketModel } from "../../../models/ticket";

jest.mock("../../../nats-wrapper");

const setup = async () => {
  const listener = new OrderCreatedListener(natsWrapper.client);

  const ticket = await TicketModel.create({
    title: "concert",
    price: 99,
    userId: "asdf",
  });

  const data: OrderCreatedEvent["data"] = {
    id: new mongoose.Types.ObjectId().toHexString(),
    version: 0,
    status: OrderStatus.Created,
    userId: "alskdfj",
    expiresAt: new Date().toISOString(),
    ticket: { id: ticket.id, price: ticket.price },
  };

  const msg = { ack: jest.fn() } as unknown as Message;

  return { listener, ticket, data, msg };
};

it("sets the orderId of the ticket", async () => {
  const { listener, ticket, data, msg } = await setup();
  await listener.onMessage(data, msg);

  const updated = await TicketModel.findById(ticket.id);
  expect(updated!.orderId).toEqual(data.id);
  expect(updated!.version).toEqual(ticket.version + 1);
});

it("acks the message", async () => {
  const { listener, data, msg } = await setup();
  await listener.onMessage(data, msg);
  expect(msg.ack).toHaveBeenCalled();
});

it("publishes a ticket updated event with the orderId", async () => {
  const { listener, ticket, data, msg } = await setup();
  await listener.onMessage(data, msg);

  expect(natsWrapper.client.publish).toHaveBeenCalled();

  const publishMock = natsWrapper.client.publish as jest.Mock;
  const [subject, json] = publishMock.mock.calls[0];
  const ticketUpdatedData = JSON.parse(json);

  expect(subject).toEqual("ticket:updated");
  expect(ticketUpdatedData.orderId).toEqual(data.id);
  expect(ticketUpdatedData.version).toEqual(ticket.version + 1);
});

it("does not ack if the ticket does not exist", async () => {
  const { listener, data, msg } = await setup();
  data.ticket.id = new mongoose.Types.ObjectId().toHexString();

  await expect(listener.onMessage(data, msg)).rejects.toThrow();
  expect(msg.ack).not.toHaveBeenCalled();
});
