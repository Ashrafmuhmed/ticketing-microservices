import { Listener, Subjects, TicketUpdatedEvent } from "@ashraf.tickets/common";
import { QUEUE_GROUP_NAME } from "./queue-group-name";
import { TicketModel } from "../../models/tickets";
import { Message } from "node-nats-streaming";
import { TicketsRepository } from "../../repository/tickets.repository";

export class TicketUpdatedListener extends Listener<TicketUpdatedEvent> {
  subject: Subjects.TicketUpdated = Subjects.TicketUpdated;
  queueGroupName = QUEUE_GROUP_NAME;

  async onMessage(data: TicketUpdatedEvent["data"], msg: Message) {
    const result = await TicketsRepository.applyUpdateEvent(data);
    if (result === "too-early")
      throw new Error("Ticket not found or out of order"); 
    msg.ack();
  }
}
