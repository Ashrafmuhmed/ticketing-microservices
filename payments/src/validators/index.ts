import { body } from "express-validator";

export const createPaymentValidator = [
  body("token").notEmpty(),
  body("orderId").notEmpty(),
];
