import { Publisher, OrderCancelledEvent, Subjects } from "@ashraf.tickets/common";

export class OrderCancelledPublisher extends Publisher<OrderCancelledEvent> {
  subject: Subjects.OrderCancelled = Subjects.OrderCancelled;
}