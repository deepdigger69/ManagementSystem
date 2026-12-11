/** Crypto payment methods a profile can be paid with: coin + network. */
export const CRYPTO_TYPES = [
  { value: "USDT_TRC20", label: "USDT (TRC20 · Tron)" },
  { value: "USDT_ERC20", label: "USDT (ERC20 · Ethereum)" },
  { value: "USDT_BEP20", label: "USDT (BEP20 · BNB Chain)" },
  { value: "USDC_ERC20", label: "USDC (ERC20 · Ethereum)" },
  { value: "USDC_SOL", label: "USDC (Solana)" },
  { value: "BTC", label: "Bitcoin (BTC)" },
  { value: "ETH", label: "Ethereum (ETH)" },
  { value: "SOL", label: "Solana (SOL)" },
  { value: "OTHER", label: "Other" },
] as const;

export type CryptoType = (typeof CRYPTO_TYPES)[number]["value"];

export function cryptoLabel(type: string | null) {
  return CRYPTO_TYPES.find((t) => t.value === type)?.label ?? type ?? "";
}

const EVM = /^0x[0-9a-fA-F]{40}$/;
const SOLANA = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

/** Address format per network, to catch typos before someone sends money. */
const ADDRESS_FORMAT: Record<CryptoType, RegExp> = {
  USDT_TRC20: /^T[1-9A-HJ-NP-Za-km-z]{33}$/,
  USDT_ERC20: EVM,
  USDT_BEP20: EVM,
  USDC_ERC20: EVM,
  ETH: EVM,
  USDC_SOL: SOLANA,
  SOL: SOLANA,
  BTC: /^(bc1[02-9ac-hj-np-z]{11,87}|[13][1-9A-HJ-NP-Za-km-z]{25,34})$/,
  OTHER: /^\S{10,128}$/,
};

export function isValidCryptoAddress(type: CryptoType, address: string) {
  return ADDRESS_FORMAT[type].test(address);
}

/** "TXk3…9fQa" for compact display. */
export function shortAddress(address: string) {
  return address.length > 14 ? `${address.slice(0, 6)}…${address.slice(-4)}` : address;
}
