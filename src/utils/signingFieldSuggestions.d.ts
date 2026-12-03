import type { SigningField, SigningSigner } from '@/types/signing';
export interface PositionedSigningText {
  pageIndex: number;
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}
export function suggestSigningFields(items: PositionedSigningText[], signers: SigningSigner[]): Array<Omit<SigningField, 'id'>>;
