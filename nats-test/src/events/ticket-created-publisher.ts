import { Publisher, Subjects, TicketCreatedEvent } from "@ashraf.tickets/common";

export class TicketCreatedPublisher extends Publisher<TicketCreatedEvent> {
  readonly subject = Subjects.TicketCreated;
}
