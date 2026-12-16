import {setGlobalOptions} from "firebase-functions";
import {HttpsError, onCall, onRequest} from "firebase-functions/https";
import {defineSecret} from "firebase-functions/params";
import {initializeApp} from "firebase-admin/app";
import {FieldValue, getFirestore} from "firebase-admin/firestore";
import Stripe from "stripe";

setGlobalOptions({region: "europe-west1", maxInstances: 1});
initializeApp();

const db = getFirestore();
const stripeKey = defineSecret("STRIPE_SECRET_KEY");
const webhookSecret = defineSecret("STRIPE_WEBHOOK_SECRET");
const DELIVERY_FEE_CENTS = 250;

export const createDeliveryPayment = onCall(
  {secrets: [stripeKey]},
  async (request) => {
    if (!request.auth) {
      throw new HttpsError("unauthenticated", "Sign in first.");
    }
    const pharmacyId = request.data?.pharmacyId;
    if (typeof pharmacyId !== "string") {
      throw new HttpsError("invalid-argument", "pharmacyId is required.");
    }
    const pharmacy = await db.doc(`pharmacies/${pharmacyId}`).get();
    if (!pharmacy.exists) {
      throw new HttpsError("not-found", "No such pharmacy.");
    }

    const order = db.collection("orders").doc();
    const stripe = new Stripe(stripeKey.value().trim());
    const intent = await stripe.paymentIntents.create({
      amount: DELIVERY_FEE_CENTS,
      currency: "eur",
      automatic_payment_methods: {enabled: true},
      metadata: {orderId: order.id, uid: request.auth.uid},
    }, {idempotencyKey: order.id});

    await order.set({
      uid: request.auth.uid,
      pharmacyId,
      amount: DELIVERY_FEE_CENTS,
      status: "pending",
      paymentIntentId: intent.id,
      createdAt: FieldValue.serverTimestamp(),
    });

    return {orderId: order.id, clientSecret: intent.client_secret};
  }
);

export const stripeWebhook = onRequest(
  {secrets: [stripeKey, webhookSecret]},
  async (req, res) => {
    if (req.method !== "POST") {
      res.status(405).send("Method Not Allowed");
      return;
    }

    const sig = req.headers["stripe-signature"];
    if (typeof sig !== "string") {
      res.status(400).send("Missing stripe-signature header");
      return;
    }

    const stripe = new Stripe(stripeKey.value().trim());
    let event: Stripe.Event;

    try {
      event = stripe.webhooks.constructEvent(
        req.rawBody,
        sig,
        webhookSecret.value().trim()
      );
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      res.status(400).send(`Webhook Error: ${message}`);
      return;
    }

    if (event.type === "payment_intent.succeeded") {
      const intent = event.data.object as Stripe.PaymentIntent;
      const orderId = intent.metadata?.orderId;
      if (orderId) {
        await db.doc(`orders/${orderId}`).update({
          status: "paid",
          paidAt: FieldValue.serverTimestamp(),
        });
      }
    }

    res.json({received: true});
  }
);
