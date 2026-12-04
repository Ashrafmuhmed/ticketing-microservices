import { Schema, model } from "mongoose";

const paymentSchema = new Schema(
  {
    orderId: { type: String, required: true, unique: true },
    stripeId: { type: String, required: true },
  },
  {
    toJSON: {
      transform(doc, ret) {
        const { _id, __v, ...rest } = ret;
        return { id: _id, ...rest };
      },
    },
  },
);

export const PaymentModel = model("Payment", paymentSchema);
