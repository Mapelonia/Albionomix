/**
 * DEMONSTRATION DATA ONLY. Used by the landing page preview, which is shown before sign-in.
 * Every value here is fabricated; nothing in the signed-in app uses it.
 */
export type Opportunity = {
  id: string;
  item: string;
  tier: string;
  city: string;
  profit: number;
  margin: number;
  silverPerFocus: number;
};

export const demoCraftingOpportunities: Opportunity[] = [
  { id: "c1", item: "Sample Plate Armor", tier: "T6.0", city: "Martlock", profit: 14_200, margin: 18.4, silverPerFocus: 168 },
  { id: "c2", item: "Sample Broadsword", tier: "T5.0", city: "Fort Sterling", profit: 9_850, margin: 15.1, silverPerFocus: 151 },
  { id: "c3", item: "Sample Leather Boots", tier: "T6.0", city: "Lymhurst", profit: 7_300, margin: 12.7, silverPerFocus: 139 },
  { id: "c4", item: "Sample Cloth Cowl", tier: "T4.0", city: "Bridgewatch", profit: 4_120, margin: 9.6, silverPerFocus: 117 },
];
