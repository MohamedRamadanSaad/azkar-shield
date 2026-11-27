/**
 * Build flags. LEGACY_TRANSFER is set only in the one-off build that updates
 * the earlier test install (package com.example.azkarshield): that build can
 * send its data to the published app, and nothing else differs.
 */
export const LEGACY_TRANSFER = process.env.EXPO_PUBLIC_LEGACY_TRANSFER === '1';
