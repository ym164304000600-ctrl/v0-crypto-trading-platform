const configuredNumber = process.env.NEXT_PUBLIC_DEPOSIT_RECEIVING_NUMBER?.trim()

// Administrators should enable a provider only after confirming its recipient account can receive transfers.
export const DEPOSIT_RECEIVING_NUMBER = configuredNumber || "01015759067"

export const VERIFIED_DEPOSIT_METHODS = {
  vodafone_cash: process.env.NEXT_PUBLIC_DEPOSIT_VODAFONE_VERIFIED === "true",
  orange_cash: process.env.NEXT_PUBLIC_DEPOSIT_ORANGE_VERIFIED === "true",
  instapay: process.env.NEXT_PUBLIC_DEPOSIT_INSTAPAY_VERIFIED === "true",
} as const
