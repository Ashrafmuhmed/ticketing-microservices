import { Message } from "node-nats-streaming";
import { Listener, OrderCancelledEvent, Subjects } from "@ashraf.tickets/common";
import { QUEUE_GROUP_NAME } from "./queue-group-name";
import { TicketModel } from "../../models/ticket";
import { TicketUpdatedPublisher } from "../publishers/ticket-updated-publisher";

export class OrderCancelledListener extends Listener<OrderCancelledEvent> {
  subject: Subjects.OrderCancelled = Subjects.OrderCancelled;
  queueGroupName = QUEUE_GROUP_NAME;

  async onMessage(data: OrderCancelledEvent["data"], msg: Message) {
    const ticket = await TicketModel.findById(data.ticket.id);
    if (!ticket) throw new Error("Ticket not found");

    if (ticket.orderId && ticket.orderId !== data.id) {
      msg.ack();
      return;
    }

    ticket.set({ orderId: undefined });
    await ticket.save();

    await new TicketUpdatedPublisher(this.client).publish({
      id: ticket.id,
      version: ticket.version,
      title: ticket.title,
      price: ticket.price,
      userId: ticket.userId,
      orderId: ticket.orderId ?? undefined,
    });

    msg.ack();
  }
}
