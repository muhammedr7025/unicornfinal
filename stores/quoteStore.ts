// ============================================================
// Zustand store for the quote builder wizard
// ============================================================

import { create } from 'zustand';
import type {
  PricingMode, PricingType, Customer,
  ProductTubingItem, ProductTestingItem, ProductAccessory,
} from '@/types';

// PostgREST serializes Postgres NUMERIC columns as strings (to avoid float
// precision loss), while INTEGER columns arrive as real numbers — hence the
// `Number(...)` wrapping around every NUMERIC field throughout this file.
type Numeric = number | string;

// The subset of a saved quote/product row that loadForEdit actually reads —
// narrower than the full Quote/QuoteProduct DB shape (which also carries
// fields like status/created_by that edit mode doesn't need), and matches
// what a Supabase `select('*')` row provides regardless of which optional
// columns happen to be null.
export interface QuoteEditInput {
  id: string;
  customer_id: string;
  customer?: Pick<Customer, 'name'> | null;
  quote_number: string;
  project_name?: string | null;
  enquiry_id?: string | null;
  pricing_mode: PricingMode;
  pricing_type: PricingType;
  custom_pricing_title?: string | null;
  custom_pricing_title_2?: string | null;
  custom_pricing_price?: Numeric | null;
  validity_days: number;
  delivery_text: string;
  payment_advance_pct: Numeric;
  payment_approval_pct: Numeric;
  payment_despatch_pct: Numeric;
  warranty_shipment_months: number;
  warranty_installation_months: number;
  freight_price?: Numeric | null;
  packing_price?: Numeric | null;
  notes?: string | null;
  exchange_rate_snapshot?: Numeric | null;
}

export interface BoughtOutModelPick {
  type: string;
  series: string;
  model: string;
  standard_special: string;
}

export interface QuoteProductEditInput {
  id: string;
  tag_number?: string | null;
  quantity: number;
  series_id: string;
  description?: string | null;
  size: string;
  rating: string;
  end_connect_type: string;
  bonnet_type: string;
  trim_type: string;
  body_bonnet_material_id?: string | null;
  plug_material_id?: string | null;
  seat_material_id?: string | null;
  stem_material_id?: string | null;
  cage_material_id?: string | null;
  cage_quantity?: Numeric | null;
  seal_ring_type?: string | null;
  has_pilot_plug?: boolean | null;
  has_actuator?: boolean | null;
  actuator_model_id?: string | null;
  has_handwheel?: boolean | null;
  handwheel_model_id?: string | null;
  // Joined from actuator_models / handwheel_prices by the edit page. The
  // product row only stores the model id; these restore the other three
  // picks (type, series, standard/special) and the model name the wizard's
  // dropdowns and Calculate Price check require.
  actuator_model?: BoughtOutModelPick | null;
  handwheel_model?: BoughtOutModelPick | null;
  discount_pct?: Numeric | null;
  mfg_profit_pct?: Numeric | null;
  bo_profit_pct?: Numeric | null;
  neg_margin_pct?: Numeric | null;
  commission_pct?: Numeric | null;
  body_cost?: Numeric | null;
  bonnet_cost?: Numeric | null;
  plug_cost?: Numeric | null;
  seat_cost?: Numeric | null;
  stem_cost?: Numeric | null;
  cage_cost?: Numeric | null;
  seal_ring_cost?: Numeric | null;
  pilot_plug_cost?: Numeric | null;
  actuator_cost?: Numeric | null;
  handwheel_cost?: Numeric | null;
  unit_price_inr?: Numeric | null;
  line_total_inr?: Numeric | null;
  tubing_items?: Pick<ProductTubingItem, 'item_name' | 'price' | 'is_preset'>[];
  testing_items?: Pick<ProductTestingItem, 'item_name' | 'price' | 'is_preset'>[];
  accessories?: Pick<ProductAccessory, 'item_name' | 'unit_price' | 'quantity'>[];
}

export interface ProductConfig {
  id: string; // client-side temp id
  tag_number: string;
  quantity: number;
  series_id: string;
  series_name: string;
  size: string;
  rating: string;
  end_connect_type: string;
  bonnet_type: string;
  trim_type: string;
  body_bonnet_material_id: string;
  body_bonnet_material_name: string;
  plug_material_id: string;
  plug_material_name: string;
  seat_material_id: string;
  seat_material_name: string;
  stem_material_id: string;
  stem_material_name: string;
  cage_material_id: string;
  cage_material_name: string;
  cage_quantity: number; // 1, 2, or 3
  seal_ring_type: string;
  has_pilot_plug: boolean;
  has_actuator: boolean;
  actuator_type: string;
  actuator_series: string;
  actuator_model_id: string;
  actuator_model_name: string;
  actuator_standard_special: string;
  has_handwheel: boolean;
  handwheel_type: string;
  handwheel_series: string;
  handwheel_model_id: string;
  handwheel_model_name: string;
  handwheel_standard_special: string;
  discount_pct: number;
  // Costs (populated after lookup)
  body_cost: number;
  bonnet_cost: number;
  plug_cost: number;
  seat_cost: number;
  stem_cost: number;
  cage_cost: number;
  seal_ring_cost: number;
  pilot_plug_cost: number;
  actuator_cost: number;
  handwheel_cost: number;
  tubing_items: Array<{ item_name: string; price: number; is_preset: boolean }>;
  testing_items: Array<{ item_name: string; price: number; is_preset: boolean }>;
  accessories: Array<{ item_name: string; unit_price: number; quantity: number }>;
  // Calculated
  unit_price: number;
  line_total: number;
  // Pricing validation
  pricing_warnings: string[];
  has_pricing_errors: boolean;
  // True when a price-affecting value changed after the last calculation
  price_stale: boolean;
  // Internal bookkeeping: bumped each time a calculation starts for this
  // product, so a late-finishing (superseded) calculation can recognize
  // it's no longer the latest and skip overwriting a newer result.
  calc_seq: number;
}

const emptyProduct = (): ProductConfig => ({
  id: crypto.randomUUID(),
  tag_number: '',
  quantity: 1,
  series_id: '',
  series_name: '',
  size: '',
  rating: '',
  end_connect_type: '',
  bonnet_type: '',
  trim_type: '',
  body_bonnet_material_id: '',
  body_bonnet_material_name: '',
  plug_material_id: '',
  plug_material_name: '',
  seat_material_id: '',
  seat_material_name: '',
  stem_material_id: '',
  stem_material_name: '',
  cage_material_id: '',
  cage_material_name: '',
  cage_quantity: 1,
  seal_ring_type: '',
  has_pilot_plug: false,
  has_actuator: false,
  actuator_type: '',
  actuator_series: '',
  actuator_model_id: '',
  actuator_model_name: '',
  actuator_standard_special: '',
  has_handwheel: false,
  handwheel_type: '',
  handwheel_series: '',
  handwheel_model_id: '',
  handwheel_model_name: '',
  handwheel_standard_special: '',
  discount_pct: 0,
  body_cost: 0,
  bonnet_cost: 0,
  plug_cost: 0,
  seat_cost: 0,
  stem_cost: 0,
  cage_cost: 0,
  seal_ring_cost: 0,
  pilot_plug_cost: 0,
  actuator_cost: 0,
  handwheel_cost: 0,
  tubing_items: [],
  testing_items: [],
  accessories: [],
  unit_price: 0,
  line_total: 0,
  pricing_warnings: [],
  has_pricing_errors: false,
  price_stale: false,
  calc_seq: 0,
});

interface QuoteState {
  // Step tracking
  currentStep: number;
  setCurrentStep: (step: number) => void;

  // Step 1: Customer & Project
  customer_id: string;
  customer_name: string;
  custom_quote_number: string;
  project_name: string;
  enquiry_id: string;
  pricing_mode: 'standard' | 'project';

  // Step 3: Terms & Pricing
  agent_commission_pct: number;
  pricing_type: 'ex-works' | 'for-site' | 'custom';
  custom_pricing_title: string;
  custom_pricing_title_2: string;
  custom_pricing_price: number;
  validity_days: number;
  delivery_text: string;
  payment_advance_pct: number;
  payment_approval_pct: number;
  payment_despatch_pct: number;
  warranty_shipment_months: number;
  warranty_installation_months: number;
  freight_price: number;
  packing_price: number;
  notes: string;
  setQuoteSettings: (settings: Partial<QuoteState>) => void;

  // Step 2: Products
  products: ProductConfig[];
  addProduct: () => void;
  updateProduct: (id: string, updates: Partial<ProductConfig>) => void;
  removeProduct: (id: string) => void;
  duplicateProduct: (id: string) => void;

  // Concurrent-calculation guard — see beginCalculation/commitCalculationResult below.
  beginCalculation: (id: string) => number;
  commitCalculationResult: (
    id: string,
    seq: number,
    snapshot: ProductConfig,
    updates: Partial<ProductConfig>
  ) => boolean;

  // Margins (loaded from global settings)
  mfg_profit_pct: number;
  bo_profit_pct: number;
  neg_margin_pct: number;
  setMargins: (margins: { mfg_profit_pct: number; bo_profit_pct: number; neg_margin_pct: number }) => void;

  // Edit mode
  edit_mode: boolean;
  edit_quote_id: string;
  exchange_rate_snapshot: number | null;
  loadForEdit: (data: { quote: QuoteEditInput; products: QuoteProductEditInput[] }) => void;

  // One-shot signal set by loadForEdit and consumed by the wizard's mount
  // effect — see consumeEditFlowEntry below for why this exists separately
  // from edit_mode.
  just_entered_edit_flow: boolean;
  consumeEditFlowEntry: () => boolean;

  // Reset
  reset: () => void;
}

const initialState = {
  currentStep: 0,
  customer_id: '',
  customer_name: '',
  custom_quote_number: '',
  project_name: '',
  enquiry_id: '',
  pricing_mode: 'standard' as const,
  agent_commission_pct: 0,
  pricing_type: 'ex-works' as const,
  custom_pricing_title: '',
  custom_pricing_title_2: '',
  custom_pricing_price: 0,
  validity_days: 30,
  delivery_text: '',
  payment_advance_pct: 30,
  payment_approval_pct: 0,
  payment_despatch_pct: 70,
  warranty_shipment_months: 18,
  warranty_installation_months: 12,
  freight_price: 0,
  packing_price: 0,
  notes: '',
  products: [] as ProductConfig[],
  mfg_profit_pct: 25,
  bo_profit_pct: 15,
  neg_margin_pct: 5,
  edit_mode: false,
  edit_quote_id: '',
  exchange_rate_snapshot: null as number | null,
  just_entered_edit_flow: false,
};

// Product keys that feed the price calculation — changing any of these
// after a calculation makes the stored price stale.
export const PRICE_AFFECTING_PRODUCT_KEYS: ReadonlyArray<keyof ProductConfig> = [
  'quantity', 'series_id', 'size', 'rating', 'end_connect_type', 'bonnet_type', 'trim_type',
  'body_bonnet_material_id', 'plug_material_id', 'seat_material_id', 'stem_material_id',
  'cage_material_id', 'cage_quantity', 'seal_ring_type', 'has_pilot_plug',
  'has_actuator', 'actuator_type', 'actuator_series', 'actuator_model_id', 'actuator_standard_special',
  'has_handwheel', 'handwheel_type', 'handwheel_series', 'handwheel_model_id', 'handwheel_standard_special',
  'tubing_items', 'testing_items', 'accessories', 'discount_pct',
];

// Quote-level keys that feed every product's price calculation.
const PRICE_AFFECTING_QUOTE_KEYS = ['agent_commission_pct', 'pricing_mode'] as const;

// Shared by updateProduct and commitCalculationResult so both apply the
// exact same staleness rule.
function applyProductUpdate(p: ProductConfig, updates: Partial<ProductConfig>): ProductConfig {
  const changed = PRICE_AFFECTING_PRODUCT_KEYS.some(
    (k) => k in updates && updates[k] !== p[k]
  );
  // Explicit price_stale in updates (the calculator clearing the flag)
  // wins over detection; detection only ever sets it to true.
  return { ...p, ...updates, ...(changed ? { price_stale: true } : {}) };
}

export const useQuoteStore = create<QuoteState>((set, get) => ({
  ...initialState,

  setCurrentStep: (step) => set({ currentStep: step }),

  setQuoteSettings: (settings) => set((state) => {
    const priceChanged = PRICE_AFFECTING_QUOTE_KEYS.some(
      (k) => k in settings && settings[k] !== state[k]
    );
    return {
      ...state,
      ...settings,
      ...(priceChanged
        ? { products: state.products.map(p => ({ ...p, price_stale: true })) }
        : {}),
    };
  }),

  addProduct: () => set((state) => ({
    products: [...state.products, emptyProduct()],
  })),

  updateProduct: (id, updates) => set((state) => ({
    products: state.products.map(p => p.id === id ? applyProductUpdate(p, updates) : p),
  })),

  // Calculating a price takes several sequential DB round-trips (see
  // lookupCosts in the quote wizard), during which the product stays fully
  // editable and nothing stops a second calculation for the same product
  // from starting. Whichever finishes last would normally win, even if it
  // started first and captured older inputs (e.g. an old discount_pct) —
  // silently clobbering a correct, newer result. beginCalculation/
  // commitCalculationResult close that gap: a result only lands if it's
  // still the most recently *started* calculation for that product AND
  // none of its price-affecting inputs moved since it captured them.
  beginCalculation: (id) => {
    let seq = 0;
    set((state) => ({
      products: state.products.map(p => {
        if (p.id !== id) return p;
        seq = p.calc_seq + 1;
        return { ...p, calc_seq: seq };
      }),
    }));
    return seq;
  },

  commitCalculationResult: (id, seq, snapshot, updates) => {
    let committed = false;
    set((state) => ({
      products: state.products.map(p => {
        if (p.id !== id || p.calc_seq !== seq) return p; // superseded by a newer calculation
        const inputsDrifted = PRICE_AFFECTING_PRODUCT_KEYS.some(k => p[k] !== snapshot[k]);
        if (inputsDrifted) return p; // this product's own inputs changed since we started
        committed = true;
        return applyProductUpdate(p, updates);
      }),
    }));
    return committed;
  },

  removeProduct: (id) => set((state) => ({
    products: state.products.filter(p => p.id !== id),
  })),

  duplicateProduct: (id) => set((state) => {
    const source = state.products.find(p => p.id === id);
    if (!source) return state;
    const clone = { ...source, id: crypto.randomUUID(), tag_number: '' };
    return { products: [...state.products, clone] };
  }),

  setMargins: (margins) => set(margins),

  loadForEdit: ({ quote, products }) => set({
    edit_mode: true,
    edit_quote_id: quote.id,
    just_entered_edit_flow: true,
    currentStep: 0,
    customer_id: quote.customer_id,
    customer_name: quote.customer?.name ?? '',
    custom_quote_number: quote.quote_number,
    project_name: quote.project_name ?? '',
    enquiry_id: quote.enquiry_id ?? '',
    pricing_mode: quote.pricing_mode,
    // commission_pct is stored per quote_product (there is no such column on
    // `quotes`), so it is restored from the saved products alongside the
    // margins below. Reading quote.commission_pct always yielded undefined,
    // which is why a reopened dealer quote showed 0% commission.
    agent_commission_pct: Number(products[0]?.commission_pct ?? 0),
    pricing_type: quote.pricing_type,
    custom_pricing_title: quote.custom_pricing_title ?? '',
    custom_pricing_title_2: quote.custom_pricing_title_2 ?? '',
    custom_pricing_price: Number(quote.custom_pricing_price ?? 0),
    validity_days: quote.validity_days,
    delivery_text: quote.delivery_text,
    payment_advance_pct: Number(quote.payment_advance_pct),
    payment_approval_pct: Number(quote.payment_approval_pct),
    payment_despatch_pct: Number(quote.payment_despatch_pct),
    warranty_shipment_months: quote.warranty_shipment_months,
    warranty_installation_months: quote.warranty_installation_months,
    freight_price: Number(quote.freight_price ?? 0),
    packing_price: Number(quote.packing_price ?? 0),
    notes: quote.notes ?? '',
    exchange_rate_snapshot: quote.exchange_rate_snapshot ? Number(quote.exchange_rate_snapshot) : null,
    mfg_profit_pct: Number(products[0]?.mfg_profit_pct ?? 25),
    bo_profit_pct: Number(products[0]?.bo_profit_pct ?? 15),
    neg_margin_pct: Number(products[0]?.neg_margin_pct ?? 5),
    products: products.map((p) => ({
      id: p.id,
      tag_number: p.tag_number ?? '',
      quantity: p.quantity,
      series_id: p.series_id,
      series_name: p.description?.split(' | ')[0] ?? '',
      size: p.size,
      rating: p.rating,
      end_connect_type: p.end_connect_type,
      bonnet_type: p.bonnet_type,
      trim_type: p.trim_type,
      body_bonnet_material_id: p.body_bonnet_material_id ?? '',
      body_bonnet_material_name: '',
      plug_material_id: p.plug_material_id ?? '',
      plug_material_name: '',
      seat_material_id: p.seat_material_id ?? '',
      seat_material_name: '',
      stem_material_id: p.stem_material_id ?? '',
      stem_material_name: '',
      cage_material_id: p.cage_material_id ?? '',
      cage_material_name: '',
      cage_quantity: Number(p.cage_quantity ?? 1),
      seal_ring_type: p.seal_ring_type ?? '',
      has_pilot_plug: p.has_pilot_plug ?? false,
      has_actuator: p.has_actuator ?? false,
      actuator_type: p.actuator_model?.type ?? '',
      actuator_series: p.actuator_model?.series ?? '',
      actuator_model_id: p.actuator_model_id ?? '',
      actuator_model_name: p.actuator_model?.model ?? '',
      actuator_standard_special: p.actuator_model?.standard_special ?? '',
      has_handwheel: p.has_handwheel ?? false,
      handwheel_type: p.handwheel_model?.type ?? '',
      handwheel_series: p.handwheel_model?.series ?? '',
      handwheel_model_id: p.handwheel_model_id ?? '',
      handwheel_model_name: p.handwheel_model?.model ?? '',
      handwheel_standard_special: p.handwheel_model?.standard_special ?? '',
      discount_pct: Number(p.discount_pct ?? 0),
      body_cost: Number(p.body_cost ?? 0),
      bonnet_cost: Number(p.bonnet_cost ?? 0),
      plug_cost: Number(p.plug_cost ?? 0),
      seat_cost: Number(p.seat_cost ?? 0),
      stem_cost: Number(p.stem_cost ?? 0),
      cage_cost: Number(p.cage_cost ?? 0),
      seal_ring_cost: Number(p.seal_ring_cost ?? 0),
      pilot_plug_cost: Number(p.pilot_plug_cost ?? 0),
      actuator_cost: Number(p.actuator_cost ?? 0),
      handwheel_cost: Number(p.handwheel_cost ?? 0),
      tubing_items: (p.tubing_items ?? []).map((t) => ({
        item_name: t.item_name,
        price: Number(t.price),
        is_preset: t.is_preset ?? false,
      })),
      testing_items: (p.testing_items ?? []).map((t) => ({
        item_name: t.item_name,
        price: Number(t.price),
        is_preset: t.is_preset ?? false,
      })),
      accessories: (p.accessories ?? []).map((a) => ({
        item_name: a.item_name,
        unit_price: Number(a.unit_price),
        quantity: a.quantity,
      })),
      unit_price: Number(p.unit_price_inr ?? 0),
      line_total: Number(p.line_total_inr ?? 0),
      pricing_warnings: [],
      has_pricing_errors: false,
      price_stale: false,
      calc_seq: 0,
    })),
  }),

  // The wizard's mount effect must reset the store on every arrival EXCEPT
  // the one redirect immediately following loadForEdit — otherwise it would
  // wipe the quote data loadForEdit just populated before the user sees it.
  // Gating that on edit_mode (as a plain boolean) doesn't work: edit_mode
  // stays true for as long as the user is editing, including if they
  // navigate away mid-edit (dashboard, sidebar) without saving. Any later
  // arrival at the wizard — e.g. clicking "New Quote" — would then see
  // edit_mode still true and skip the reset, silently reopening the
  // abandoned edit instead of starting a blank quote. This flag is
  // consumed (read once, then cleared) so only that one redirect is exempt.
  consumeEditFlowEntry: () => {
    const wasEntering = get().just_entered_edit_flow;
    if (wasEntering) set({ just_entered_edit_flow: false });
    return wasEntering;
  },

  reset: () => set({ ...initialState, products: [] }),
}));

export { emptyProduct };
