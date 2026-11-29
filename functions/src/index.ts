import { initializeApp } from "firebase-admin/app"
import { FieldValue, getFirestore } from "firebase-admin/firestore"
import { HttpsError, onCall } from "firebase-functions/v2/https"

initializeApp()
const firestore = getFirestore()
const MIN_CONTRACT_AMOUNT = 500
const MAX_CONTRACT_AMOUNT = 280000

export const submitContractApplication = onCall({ region: "us-central1" }, async (request) => {
  const uid = request.auth?.uid
  if (!uid) throw new HttpsError("unauthenticated", "Sign in before continuing.")

  const { contractId, amount, confirmed } = request.data as {
    contractId?: unknown
    amount?: unknown
    confirmed?: unknown
  }
  if (typeof contractId !== "string" || !/^[a-zA-Z0-9_-]{1,150}$/.test(contractId)) {
    throw new HttpsError("invalid-argument", "Choose a valid contract.")
  }
  if (typeof amount !== "number" || !Number.isFinite(amount) || Math.round(amount * 100) !== amount * 100 || amount < MIN_CONTRACT_AMOUNT || amount > MAX_CONTRACT_AMOUNT) {
    throw new HttpsError("invalid-argument", "Contract amount must be between EGP 500 and EGP 280,000.")
  }
  if (confirmed !== true) throw new HttpsError("failed-precondition", "Review and confirm the contract terms first.")

  const contractRef = firestore.doc(`contracts/${contractId}`)
  const applicationRef = firestore.doc(`users/${uid}/contractApplications/${contractId}`)
  const walletRef = firestore.doc(`wallets/${uid}`)
  const transactionRef = firestore.doc(`transactions/contract-${uid}-${contractId}`)
  const notificationRef = firestore.doc(`notifications/contract-${uid}-${contractId}`)

  return firestore.runTransaction(async (transaction) => {
    const [contractSnapshot, applicationSnapshot] = await Promise.all([
      transaction.get(contractRef),
      transaction.get(applicationRef),
    ])
    if (!contractSnapshot.exists) throw new HttpsError("not-found", "This contract is no longer available.")
    const contract = contractSnapshot.data()!
    if (contract.isPublished !== true || contract.status !== "open") {
      throw new HttpsError("failed-precondition", "This contract is not accepting applications.")
    }
    if (applicationSnapshot.exists) {
      return { applicationId: applicationRef.id, status: applicationSnapshot.data()?.status ?? "submitted", alreadySubmitted: true }
    }

    if (contract.isDemo === true) {
      transaction.create(applicationRef, {
        contractId,
        companyId: contract.companyId ?? null,
        contractTitle: contract.title ?? "Demo opportunity",
        companyName: contract.companyName ?? "Demo company",
        userId: uid,
        status: "demo_interest",
        isDemo: true,
        createdAt: FieldValue.serverTimestamp(),
      })
      transaction.create(notificationRef, {
        userId: uid,
        type: "contract_application",
        title: "Demo inquiry submitted",
        body: "Your demo inquiry was saved. No funds were used and no contract was formed.",
        href: "/my-contracts",
        read: false,
        createdAt: FieldValue.serverTimestamp(),
      })
      return { applicationId: applicationRef.id, status: "demo_interest", alreadySubmitted: false }
    }

    const companyId = typeof contract.companyId === "string" ? contract.companyId : ""
    if (!companyId) throw new HttpsError("failed-precondition", "The company verification record is missing.")
    const companyRef = firestore.doc(`companies/${companyId}`)
    const [companySnapshot, walletSnapshot] = await Promise.all([
      transaction.get(companyRef),
      transaction.get(walletRef),
    ])
    if (!companySnapshot.exists || companySnapshot.data()?.verified !== true || companySnapshot.data()?.isDemo === true || companySnapshot.data()?.status !== "published") {
      throw new HttpsError("failed-precondition", "Only verified, non-demo companies can accept paid participation.")
    }
    if (contract.verified !== true || contract.documentedTerms !== true || typeof contract.terms !== "string" || !contract.terms.trim() || typeof contract.documentationUrl !== "string" || !/^https:\/\//i.test(contract.documentationUrl)) {
      throw new HttpsError("failed-precondition", "This contract does not have verified documentation and approved terms.")
    }
    const minimum = Number(contract.minimumParticipation ?? MIN_CONTRACT_AMOUNT)
    const maximum = Number(contract.maximumParticipation ?? MAX_CONTRACT_AMOUNT)
    if (!Number.isFinite(minimum) || !Number.isFinite(maximum) || minimum < MIN_CONTRACT_AMOUNT || maximum > MAX_CONTRACT_AMOUNT || maximum < minimum || amount < minimum || amount > maximum) {
      throw new HttpsError("invalid-argument", "The selected amount is outside this company’s contract limits.")
    }
    if (!walletSnapshot.exists) throw new HttpsError("failed-precondition", "No wallet balance is available for this account.")
    const wallet = walletSnapshot.data()!
    const balance = Number(wallet.egpBalance)
    const commissionPercent = Number(contract.commissionPercent ?? 0)
    const fixedFee = Number(contract.feeAmount ?? 0)
    if (!Number.isFinite(balance) || balance < 0 || !Number.isFinite(commissionPercent) || commissionPercent < 0 || commissionPercent > 100 || !Number.isFinite(fixedFee) || fixedFee < 0 || fixedFee > MAX_CONTRACT_AMOUNT) {
      throw new HttpsError("failed-precondition", "Wallet or contract fee data is invalid.")
    }
    const fees = Math.round((amount * commissionPercent / 100 + fixedFee) * 100) / 100
    const totalDebit = Math.round((amount + fees) * 100) / 100
    if (balance < totalDebit) throw new HttpsError("failed-precondition", "Insufficient EGP wallet balance for the amount and fees.")

    const remainingBalance = Math.round((balance - totalDebit) * 100) / 100
    transaction.update(walletRef, { egpBalance: remainingBalance, updatedAt: FieldValue.serverTimestamp() })
    transaction.create(transactionRef, {
      userId: uid,
      type: "contract_payment",
      contractId,
      amount,
      fees,
      total: totalDebit,
      currency: "EGP",
      status: "completed",
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    })
    transaction.create(applicationRef, {
      contractId,
      companyId,
      contractTitle: contract.title ?? "Contract opportunity",
      companyName: contract.companyName ?? companySnapshot.data()?.name ?? "Verified company",
      userId: uid,
      amount,
      fees,
      totalDebit,
      remainingBalance,
      termsSnapshot: contract.terms,
      status: "submitted",
      isDemo: false,
      transactionId: transactionRef.id,
      createdAt: FieldValue.serverTimestamp(),
    })
    transaction.create(notificationRef, {
      userId: uid,
      type: "contract_application",
      title: "Contract request submitted",
      body: `Your request for ${contract.title ?? "a contract"} has been submitted for review.`,
      href: "/my-contracts",
      read: false,
      createdAt: FieldValue.serverTimestamp(),
    })
    return { applicationId: applicationRef.id, transactionId: transactionRef.id, status: "submitted", remainingBalance, totalDebit, alreadySubmitted: false }
  })
})
