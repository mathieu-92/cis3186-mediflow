# MediFlow — Smart Treatment Tracker & Pharmacy M-Commerce

Cross-platform mobile application built with **React Native** and **Expo** for the **CIS3186 (Mobile Device Programming)** course at the University of Malta. MediFlow bridges daily treatment adherence tracking with pharmacy inventory management and M-commerce ordering.

## Team
* **Salducci Mathieu**
* **Ethan Cossais**
* **Axel Mollard**
* **Pedro Vianna**
* **Pablo López**
* **Georgian Sorin Iancu**

## Key Features
* **My Day:** Daily medication adherence checklist with a dynamic *Replenish Now* alert triggered whenever stock drops below 5 remaining doses.
* **Store:** Categorized pharmacy catalog separating OTC items and medical supplies (direct 1-click checkout) from prescription medications (clinical verification and pharmacy approval workflow).
* **Booking:** Date and time slot selector for medical appointments and teleconsultations.
* **Checkout:** Secure payment processing powered by **Firebase Cloud Functions** and **Stripe** with real-time order status synchronization in Firestore.
* **Accessibility & UX:** Minimum $48\times48\text{dp}$ touch targets, high-contrast Material 3 interface, and usability evaluation using the **System Usability Scale (SUS)**.

## Tech Stack
* **Mobile Frontend:** React Native + Expo + Material UI / React Native Paper
* **Backend & Database:** Firebase Authentication, Cloud Firestore, Firebase Cloud Functions
* **Payments:** Stripe Checkout & Webhooks
* **Version Control:** Git & GitHub

## Firestore Data Schema
* `users`: `userId` (PK), `name`
* `health_treatments`: `treatmentId` (PK), `userId` (FK), `medicationName`, `remainingDoses`, `linkedProductId` (FK)
* `catalog_items`: `itemId` (PK), `title & type`, `price`, `stockOrSlots`, `isSubscription`, `healthCategory`
* `orders_bookings`: `orderId` (PK), `userId` (FK), `treatments` (Array), `items` (Array), `status`

## Local Setup & Installation
1. Clone the repository:
   ```bash
   git clone [https://github.com/mathieu-92/cis3186-mediflow.git](https://github.com/mathieu-92/cis3186-mediflow.git)
   cd cis3186-mediflow
