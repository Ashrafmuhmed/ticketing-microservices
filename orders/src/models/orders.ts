import { Schema, model, InferSchemaType, HydratedDocument } from "mongoose";
// import { OrderStatus } from "@ashraf.tickets/common";
import { OrderStatus } from "../types/order-status";

const orderSchema = new Schema(
  {
    userId: { type: String, required: true },
    status: {
      type: String,
      required: true,
      enum: Object.values(OrderStatus),
      default: OrderStatus.Created,
    },
    expiresAt: { type: Date },
    ticket: { type: Schema.Types.ObjectId, ref: "Tickets", required: true },
  },
  {
    optimisticConcurrency:true,
    versionKey: "version",
    toJSON: {
      transform(doc, ret) {
        const { _id, __v, ...rest } = ret;
        return { id: _id, ...rest };
      },
    },
  },
);

export const OrderModel = model("Order", orderSchema);