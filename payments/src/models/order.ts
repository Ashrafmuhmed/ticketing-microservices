import { Schema, model, InferSchemaType, HydratedDocument } from "mongoose";
import { OrderStatus } from "@ashraf.tickets/common";

const orderSchema = new Schema(
  {
    userId: { type: String, required: true },
    price: { type: Number, required: true },
    status: { type: String, required: true, enum: Object.values(OrderStatus) },
  },
  {
    versionKey: "version",
    optimisticConcurrency: true,
    toJSON: {
      transform(doc, ret) {
        const { _id, ...rest } = ret;
        return { id: _id, ...rest };
      },
    },
  },
);

export const OrderModel = model("Order", orderSchema);
