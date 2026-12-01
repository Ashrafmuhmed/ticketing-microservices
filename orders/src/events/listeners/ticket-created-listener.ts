import { Listener, Subjects, TicketCreatedEvent } from "@ashraf.tickets/common";
import { QUEUE_GROUP_NAME } from "./queue-group-name";
import { Message } from "node-nats-streaming";
import { TicketModel } from "../../models/tickets";

export class ticketCreatedListener extends Listener<TicketCreatedEvent> {
  subject: Subjects.TicketCreated = Subjects.TicketCreated;
  queueGroupName: string = QUEUE_GROUP_NAME;
  async onMessage(
    data: { id: string; title: string; price: number; userId: string },
    msg: Message,
  ): Promise<void> {
    await TicketModel.create({
      _id: data.id,
      price: data.price,
      title: data.title,
    });
    msg.ack();
  }
}
