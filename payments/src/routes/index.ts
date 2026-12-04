import { Request, Response, Router } from "express";
import { isValidObjectId } from "mongoose";
import {
  NotFoundError,
  requireAuth,
  validateRequest,
  BadRequestError,
  NotAuthorizedError,
  OrderStatus,
} from "@ashraf.tickets/common";
import { createPaymentValidator } from "../validators";
import { OrderModel } from "../models/order";
import { PaymentModel } from "../models/payments";
import { stripe } from "../stripe";
import { PaymentCreatedPublisher } from "../events/publishers/payment-created-publisher";
import { natsWrapper } from "../nats-wrapper";

const router = Router();

router.post(
  "",
  requireAuth,
  createPaymentValidator,
  validateRequest,
  async (req: Request, res: Response) => {
    const { token, orderId } = req.body;

    if (!isValidObjectId(orderId)) throw new NotFoundError("order not found");
    const order = await OrderModel.findById(orderId);
    if (!order) throw new NotFoundError("order not found");
    if (order.userId !== req.currentUser!.id) throw new NotAuthorizedError();
    if (order.status === OrderStatus.Cancelled)
      throw new BadRequestError("Cannot pay for a cancelled order");
    if (order.status === OrderStatus.Complete)
      throw new BadRequestError("Order already paid");

    let intentId: string;
    try {
      const intent = await stripe.paymentIntents.create({
        amount: Math.round(order.price * 100),
        currency: "usd",
        payment_method: token,
        allowed_payment_method_types: ["card"],
        confirm: true,
        metadata: { orderId: order.id },
      });
      if (intent.status !== "succeeded") {
        throw new Error(`PaymentIntent status: ${intent.status}`);
      }
      intentId = intent.id;
    } catch (err) {
      console.error("Stripe payment failed:", (err as Error).message);
      throw new BadRequestError("Payment was not completed");
    }

    const payment = await PaymentModel.create({ orderId, stripeId: intentId });

    await new PaymentCreatedPublisher(natsWrapper.client).publish({
      id: payment.id,
      orderId: payment.orderId,
      stripeId: payment.stripeId,
    });

    res.status(201).send({ id: payment.id });
  },
);

export { router as paymentRoutes };
