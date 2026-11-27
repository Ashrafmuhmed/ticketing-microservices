import {
  Publisher,
  Subjects,
  TicketCreatedEvent,
} from "@ashraf.tickets/common";

export class TicketCreatedPublisher extends Publisher<TicketCreatedEvent> {
  subject: Subjects.TicketCreated = Subjects.TicketCreated;
}
