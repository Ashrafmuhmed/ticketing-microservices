import { TicketModel } from "../models/tickets";

export const TicketsRepository = {
  async applyUpdateEvent(event: {
    id: string;
    version: number;
    title: string;
    price: number;
  }) {
    const updated = await TicketModel.findOneAndUpdate(
      { _id: event.id, version: event.version - 1 },
      {
        $set: {
          title: event.title,
          price: event.price,
          version: event.version,
        },
      },
    );
    if (updated) return "applied";

    const already = await TicketModel.exists({
      _id: event.id,
      version: { $gte: event.version },
    });
    return already ? "duplicate" : "too-early";
  },
};
