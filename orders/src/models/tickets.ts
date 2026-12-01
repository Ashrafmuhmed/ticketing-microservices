import { Schema, InferSchemaType, model } from "mongoose";

const ticketSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
    },
  },
  {
    versionKey: "version",
    optimisticConcurrency: true,
    toJSON: {
      transform(doc, ret) {
        const { _id, __v, ...rest } = ret;
        return { id: _id, ...rest };
      },
    },
  },
);

export const TicketModel = model("Tickets", ticketSchema);
