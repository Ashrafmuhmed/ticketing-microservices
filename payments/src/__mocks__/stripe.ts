export const stripe = {
  paymentIntents: {
    create: jest.fn().mockResolvedValue({ id: "pi_test", status: "succeeded" }),
  },
};
