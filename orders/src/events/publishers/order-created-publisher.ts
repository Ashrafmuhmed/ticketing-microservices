import { Publisher, OrderCreatedEvent, Subjects } from "@ashraf.tickets/common";

export class OrderCreatedPublisher extends Publisher<OrderCreatedEvent> {
  subject: Subjects.OrderCreated = Subjects.OrderCreated;
}