export type ResourceKey =
  | 'clients'
  | 'contacts'
  | 'addresses'
  | 'products'
  | 'quotes'
  | 'invoices'
  | 'companies'
  | 'settings'
  | 'users';

export type ActionKey = 'view' | 'edit' | 'delete' | 'exportCsv';

export type ResourcePermission = Record<ActionKey, boolean>;
export type PermissionsMap = Record<ResourceKey, ResourcePermission>;

export interface AuthUser {
  id: string;
  email: string;
  isAdmin: boolean;
  role: {
    id: string;
    name: string;
    isSystemAdmin: boolean;
    isSystemOperator: boolean;
  };
  permissions: PermissionsMap;
}

export interface RoleItem {
  id: string;
  name: string;
  description: string | null;
  isSystemAdmin: boolean;
  isSystemOperator: boolean;
  permissions: PermissionsMap;
  createdByEmail?: string | null;
  updatedByEmail?: string | null;
  createdAt?: string;
  updatedAt?: string;
  _count?: { users: number };
}

export interface UserItem {
  id: string;
  email: string;
  active: boolean;
  roleId: string;
  role: {
    id: string;
    name: string;
    isSystemAdmin: boolean;
    isSystemOperator: boolean;
  };
  createdByEmail?: string | null;
  updatedByEmail?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuditFields {
  createdByEmail?: string | null;
  updatedByEmail?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CompanyItem extends AuditFields {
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

export interface ProductItem extends AuditFields {
  id: string;
  name: string;
  unitPrice: number | string;
  taxRate: number | string;
}

export interface ContactTypeItem extends AuditFields {
  id: string;
  name: string;
  weight: number;
  isDefault: boolean;
  _count?: { contacts: number };
}

export interface AddressTypeItem extends AuditFields {
  id: string;
  name: string;
  weight: number;
  isProtected: boolean;
  isDefault: boolean;
  _count?: { addresses: number };
}

export interface ClientContactItem extends AuditFields {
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

export interface ClientAddressItem extends AuditFields {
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

export interface ClientItem extends AuditFields {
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

export interface QuoteItem extends AuditFields {
  id: string;
  series: string;
  number: number;
  companyId: string;
  company: CompanyItem;
  companyNameSnapshot: string;
  companyTaxIdSnapshot: string | null;
  companyEmailSnapshot: string | null;
  companyPhoneSnapshot: string | null;
  companyAddressSnapshot: string | null;
  companyLegalInfoSnapshot: string | null;
  clientId: string | null;
  client: ClientItem | null;
  clientNameSnapshot: string;
  clientTaxIdSnapshot: string | null;
  clientEmailSnapshot: string | null;
  clientPhoneSnapshot: string | null;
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

export interface InvoiceItem extends AuditFields {
  id: string;
  series: string;
  number: number;
  companyId: string;
  company: CompanyItem;
  companyNameSnapshot: string;
  companyTaxIdSnapshot: string | null;
  companyEmailSnapshot: string | null;
  companyPhoneSnapshot: string | null;
  companyAddressSnapshot: string | null;
  companyLegalInfoSnapshot: string | null;
  clientId: string | null;
  client: ClientItem | null;
  clientNameSnapshot: string;
  clientTaxIdSnapshot: string | null;
  clientEmailSnapshot: string | null;
  clientPhoneSnapshot: string | null;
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
