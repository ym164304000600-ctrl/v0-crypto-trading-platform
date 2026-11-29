const configuredNumber = process.env.NEXT_PUBLIC_DEPOSIT_RECEIVING_NUMBER?.trim()

// The recipient is public transfer information; administrators can override it in the Vercel project environment.
export const DEPOSIT_RECEIVING_NUMBER = configuredNumber || "01015759067"
