export const TAGLINE = "Give. Withdraw. Erase. Prove it.";

export const MANDATORY_BADGE = "Guidance Only — Not Legal Certification";

export const DRAFT_WATERMARK = "DRAFT — Guidance Only";

export const SANDBOX_OTP_CODE = "123456";

export const SANDBOX_OAUTH_TOKEN = "dl_oauth_tok_402";

export const LIMITATION_TEXT =
  "Copies already shared with delivery partners or third parties, historical database backups taken prior to erasure, downloaded exports/screenshots, and emails/messages already sent cannot be recalled or erased by this engine.";

export const ASSUMPTIONS_AND_BOUNDARIES = [
  "Guidance Only: Aligns with DPDP Act principles as an engineering prototype, not legal advice or formal compliance certification.",
  "Third-Party & Backup Boundary: Copies already shared with delivery partners, prior database backups, downloaded exports/screenshots, and already-sent messages cannot be recalled. Backup tombstones prevent re-identification on restore.",
  "Zero Real IDs: DigiLocker Sandbox OAuth and 2FA OTP (123456) are simulated flows. No Aadhaar, PAN, or real Government ID numbers are ever collected or stored.",
  "Scoped AI Guardrail: The breach analyzer receives only anonymized counts, field names, and masked tokens—never raw DB rows, passwords, or payment data.",
  "Synthetic Data Only: All 120 user accounts (user_301 to user_420, including Sunita user_402 and Aarav user_405) are entirely synthetic.",
];

export const GENESIS_HASH = "GENESIS_00000000";

export type ConsentField = "email" | "phone" | "location" | "profile_bundle";
export type ConsentPurpose =
  | "order_updates"
  | "marketing"
  | "delivery"
  | "recommendations"
  | "third_party_sharing";

export interface ConsentPairMeta {
  id: string;
  field: ConsentField;
  purpose: ConsentPurpose;
  labelEn: string;
  labelKn: string;
  whyNeededEn: string;
  whyNeededKn: string;
  isEssential: boolean;
  actionButtonEn: string;
  actionButtonKn: string;
  seedActionKey:
    | "order_email"
    | "promo_email"
    | "delivery_call"
    | "location_trends"
    | "third_party_share";
}

export const CONSENT_PAIRS: ConsentPairMeta[] = [
  {
    id: "email_order_updates",
    field: "email",
    purpose: "order_updates",
    labelEn: "Order Updates",
    labelKn: "ಆರ್ಡರ್ ಅಪ್‌ಡೇಟ್‌ಗಳು",
    whyNeededEn:
      "Required to send your dress order invoice and delivery status.",
    whyNeededKn:
      "ನಿಮ್ಮ ಉಡುಪಿನ ಆರ್ಡರ್ ಬಿಲ್ ಮತ್ತು ಡೆಲಿವರಿ ಸ್ಥಿತಿಯನ್ನು ಕಳುಹಿಸಲು ಅಗತ್ಯವಿದೆ.",
    isEssential: true,
    actionButtonEn: "Send Order Email",
    actionButtonKn: "ಆರ್ಡರ್ ಇಮೇಲ್ ಕಳುಹಿಸಿ",
    seedActionKey: "order_email",
  },
  {
    id: "email_marketing",
    field: "email",
    purpose: "marketing",
    labelEn: "Promotional Offers",
    labelKn: "ಪ್ರಚಾರದ ಆಫರ್‌ಗಳು",
    whyNeededEn: "Optional: Used to send sale alerts.",
    whyNeededKn: "ಐಚ್ಛಿಕ: ರಿಯಾಯಿತಿ ಮತ್ತು ಸೇಲ್ ಎಚ್ಚರಿಕೆಗಳನ್ನು ಕಳುಹಿಸಲು.",
    isEssential: false,
    actionButtonEn: "Send Promo Email",
    actionButtonKn: "ಪ್ರೋಮೋ ಇಮೇಲ್ ಕಳುಹಿಸಿ",
    seedActionKey: "promo_email",
  },
  {
    id: "phone_delivery",
    field: "phone",
    purpose: "delivery",
    labelEn: "Delivery Coordination",
    labelKn: "ಡೆಲಿವರಿ ಸಮನ್ವಯ",
    whyNeededEn: "Required so the courier driver can reach you.",
    whyNeededKn:
      "ಡೆಲಿವರಿ ಡ್ರೈವರ್ ನಿಮ್ಮನ್ನು ಸಂಪರ್ಕಿಸಲು ಇದು ಅಗತ್ಯವಿದೆ.",
    isEssential: true,
    actionButtonEn: "Trigger Delivery Call",
    actionButtonKn: "ಡೆಲಿವರಿ ಕರೆ ಮಾಡಿ",
    seedActionKey: "delivery_call",
  },
  {
    id: "location_recommendations",
    field: "location",
    purpose: "recommendations",
    labelEn: "Nearby Style Trends",
    labelKn: "ಹತ್ತಿರದ ಸ್ಟೈಲ್ ಟ್ರೆಂಡ್‌ಗಳು",
    whyNeededEn: "Optional: Shows outfits popular in your city.",
    whyNeededKn:
      "ಐಚ್ಛಿಕ: ನಿಮ್ಮ ನಗರದಲ್ಲಿ ಜನಪ್ರಿಯವಾದ ಉಡುಪುಗಳನ್ನು ತೋರಿಸುತ್ತದೆ.",
    isEssential: false,
    actionButtonEn: "Get Location Trends",
    actionButtonKn: "ಸ್ಥಳ ಟ್ರೆಂಡ್‌ಗಳನ್ನು ಪಡೆಯಿರಿ",
    seedActionKey: "location_trends",
  },
  {
    id: "profile_bundle_third_party",
    field: "profile_bundle",
    purpose: "third_party_sharing",
    labelEn: "3rd-Party Partner Sharing",
    labelKn: "3ನೇ ಪಕ್ಷದ ಪಾಲುದಾರರೊಂದಿಗೆ ಹಂಚಿಕೆ",
    whyNeededEn:
      "Optional: Shares contact/preferences with external ad & partner apps.",
    whyNeededKn:
      "ಐಚ್ಛಿಕ: ಹೊರಗಿನ ಜಾಹೀರಾತು ಮತ್ತು ಪಾಲುದಾರ ಆ್ಯಪ್‌ಗಳೊಂದಿಗೆ ಸಂಪರ್ಕ/ಆದ್ಯತೆಗಳನ್ನು ಹಂಚಿಕೊಳ್ಳುತ್ತದೆ.",
    isEssential: false,
    actionButtonEn: "Share with 3rd-Party Partner App",
    actionButtonKn: "3ನೇ ಪಕ್ಷದ ಪಾಲುದಾರ ಆ್ಯಪ್‌ಗೆ ಹಂಚಿ",
    seedActionKey: "third_party_share",
  },
];
