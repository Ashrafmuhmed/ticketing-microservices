import {
  Publisher,
  Subjects,
  TicketUpdatedEvent,
} from "@ashraf.tickets/common";

export class TicketUpdatedPublisher extends Publisher<TicketUpdatedEvent> {
  subject: Subjects.TicketUpdated = Subjects.TicketUpdated;
}
