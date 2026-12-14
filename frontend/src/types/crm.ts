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
