export interface CompanyItem {
  id: string;
  name: string;
  taxId: string | null;
  email: string | null;
  phonePrefix: string;
  phone: string | null;
  address: string | null;
  postalCode: string | null;
  city: string | null;
  province: string | null;
  country: string;
  legalInfo: string | null;
  quoteSeries: string;
  invoiceSeries: string;
  hasLogo: boolean;
  logoUrl: string | null;
  isDefault: boolean;
  _count?: { quotes: number; invoices: number };
}

export interface ProductItem {
  id: string;
  name: string;
  unitPrice: number | string;
  taxRate: number | string;
}

export interface ContactTypeItem {
  id: string;
  name: string;
  weight: number;
  isDefault: boolean;
  _count?: { contacts: number };
}

export interface AddressTypeItem {
  id: string;
  name: string;
  weight: number;
  isProtected: boolean;
  isDefault: boolean;
  _count?: { addresses: number };
}

export interface ClientContactItem {
  id: string;
  clientId: string;
  contactTypeId: string;
  contactType: ContactTypeItem;
  name: string;
  email: string | null;
  phonePrefix: string;
  phone: string | null;
  weight: number;
  notes: string | null;
}

export interface ClientAddressItem {
  id: string;
  clientId: string;
  addressTypeId: string;
  addressType: AddressTypeItem;
  label: string | null;
  street: string;
  postalCode: string | null;
  city: string | null;
  province: string | null;
  country: string;
  weight: number;
  notes: string | null;
}

export interface ClientItem {
  id: string;
  name: string;
  taxId: string | null;
  email: string | null;
  phonePrefix: string;
  phone: string | null;
  notes: string | null;
  createdAt: string;
  contacts: ClientContactItem[];
  addresses: ClientAddressItem[];
  _count?: {
    invoices: number;
    contacts: number;
    addresses: number;
  };
}

export interface DocumentLineItem {
  id?: string;
  position: number;
  description: string;
  quantity: number | string;
  unitPrice: number | string;
  taxRate: number | string;
  subtotal: number | string;
  taxAmount: number | string;
  total: number | string;
}

export interface QuoteItem {
  id: string;
  series: string;
  number: number;
  companyId: string;
  company: CompanyItem;
  clientId: string | null;
  client: ClientItem | null;
  billingAddressId: string | null;
  billingAddressSnapshot: string;
  issueDate: string;
  validUntil: string;
  status: 'DRAFT' | 'SENT' | 'ACCEPTED' | 'REJECTED';
  isExpired: boolean;
  subtotal: number | string;
  taxAmount: number | string;
  total: number | string;
  notes: string | null;
  lines: DocumentLineItem[];
  invoice?: {
    id: string;
    series: string;
    number: number;
    status: 'ISSUED' | 'PAID' | 'CANCELLED';
  } | null;
}

export interface InvoiceItem {
  id: string;
  series: string;
  number: number;
  companyId: string;
  company: CompanyItem;
  clientId: string | null;
  client: ClientItem | null;
  billingAddressId: string | null;
  billingAddressSnapshot: string;
  quoteId: string | null;
  quote?: {
    id: string;
    series: string;
    number: number;
  } | null;
  issueDate: string;
  dueDate: string | null;
  status: 'ISSUED' | 'PAID' | 'CANCELLED';
  paidAt: string | null;
  accountingEntry: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  subtotal: number | string;
  taxAmount: number | string;
  total: number | string;
  notes: string | null;
  lines: DocumentLineItem[];
}
