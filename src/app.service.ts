import { Injectable } from '@nestjs/common';
import { promises as fs, existsSync } from 'fs';
import { join } from 'path';

const DATA_DIR = join(process.cwd(), 'data');
const CSV_PATH = join(DATA_DIR, 'orders.csv');
const CSV_HEADER = 'timestamp,name,country,city,zip,email,product,quantity,card_last4,card_expiry,card_name,comments\r\n';
const ALLOWED_PRODUCTS = new Set(['Laptop', 'Keyboard', 'Monitor']);

@Injectable()
export class AppService {
  async saveOrder(order: OrderDto): Promise<void> {
    if (!existsSync(CSV_PATH)) {
      await fs.mkdir(DATA_DIR, { recursive: true });
      await fs.writeFile(CSV_PATH, CSV_HEADER, 'utf8');
    }

    const timestamp = new Date().toISOString();
    const digits = (order.payment || '').replace(/[^0-9]/g, '');
    const last4 = digits.slice(-4);
    const row = [
      timestamp,
      order.name,
      order.country,
      order.city,
      order.zip,
      order.email,
      order.product,
      String(order.quantity),
      last4,
      order.cardExpiry ?? '',
      order.cardName ?? '',
      order.comments ?? '',
    ]
      .map(csvEscape)
      .join(',') + '\r\n';

    await fs.appendFile(CSV_PATH, row, 'utf8');
  }

  validateOrder(input: OrderDto): Record<string, string> {
    const errors: Record<string, string> = {};
    const name = input.name;
    const country = input.country;
    const city = input.city;
    const zip = input.zip;
    const email = input.email;
    const product = input.product;
    const payment = input.payment ?? '';
    const cardExpiry = input.cardExpiry ?? '';
    const cardCvv = input.cardCvv ?? '';
    const cardName = input.cardName ?? '';
    const comments = input.comments ?? '';
    const quantityRaw = input.quantity;

    const reName = /^[A-Za-zÀ-ÖØ-öø-ÿÁÉÍÓÖŐÚÜŰáéíóöőúüű' -]{2,60}$/;
    const rePlace = /^[A-Za-zÀ-ÖØ-öø-ÿÁÉÍÓÖŐÚÜŰáéíóöőúüű .'-]{2,60}$/;
    const reZipHu = /^\d{4}$/;
    const reEmail = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
  const reCardDigits = /^\d{13,19}$/;
  const reExpiry = /^(0[1-9]|1[0-2])\/(\d{2})$/;
  const reCvv = /^\d{3,4}$/;

    if (!name) errors.name = 'Név kötelező.';
    else if (!reName.test(name)) errors.name = 'Adj meg érvényes nevet (2-60 karakter, betűk, szóköz, - és \' karakterek).';

    if (!country) errors.country = 'Ország kötelező.';
    else if (!rePlace.test(country)) errors.country = 'Érvényes országnevet adj meg.';

    if (!city) errors.city = 'Város kötelező.';
    else if (!rePlace.test(city)) errors.city = 'Érvényes városnevet adj meg.';

    if (!zip) errors.zip = 'Irányítószám kötelező.';
    else if (!reZipHu.test(zip)) errors.zip = 'Irányítószám 4 számjegy legyen.';

    if (!email) errors.email = 'Email kötelező.';
    else if (!reEmail.test(email)) errors.email = 'Adj meg érvényes email címet.';

  if (!product) errors.product = 'Termék kiválasztása kötelező.';
  else if (!ALLOWED_PRODUCTS.has(product)) errors.product = 'Ismeretlen termék.';

    const qNum = typeof quantityRaw === 'string' ? Number(quantityRaw) : Number(quantityRaw ?? NaN);
    if (!quantityRaw && quantityRaw !== 0) errors.quantity = 'Mennyiség kötelező.';
    else if (!Number.isFinite(qNum) || qNum < 1 || !Number.isInteger(qNum)) errors.quantity = 'Mennyiség 1 vagy annál nagyobb egész szám legyen.';

    const digitsOnly = payment.replace(/[^0-9]/g, '');
    if (!payment) errors.payment = 'Kártyaszám kötelező.';
    else if (!reCardDigits.test(digitsOnly)) errors.payment = 'Adj meg érvényes kártyaszámot (13-19 számjegy).';

    if (!cardExpiry) errors.cardExpiry = 'Lejárat kötelező (MM/YY).';
    else if (!reExpiry.test(cardExpiry)) errors.cardExpiry = 'Lejárat formátuma MM/YY.';
    else {
      const [mm, yy] = cardExpiry.split('/');
      const month = Number(mm);
      const year = 2000 + Number(yy);
      const now = new Date();
      const endOfMonth = new Date(year, month, 0);
      if (endOfMonth < new Date(now.getFullYear(), now.getMonth(), 1)) {
        errors.cardExpiry = 'A kártya lejárt.';
      }
    }

    if (!cardCvv) errors.cardCvv = 'CVV kötelező.';
    else if (!reCvv.test(cardCvv)) errors.cardCvv = 'CVV 3-4 számjegy.';

    if (!cardName) errors.cardName = 'Kártyabirtokos neve kötelező.';
    else if (!reName.test(cardName)) errors.cardName = 'Adj meg érvényes nevet a kártyán szereplő formában.';

    if (comments && comments.length > 500) {
      errors.comments = 'Megjegyzés legfeljebb 500 karakter lehet.';
    }

    return errors;
  }

  parseAndValidate(raw: any): { order: OrderDto; errors: Record<string, string> } {
    const t = (v: any) => (v ?? '').toString().trim();
    const order: OrderDto = {
      name: t(raw.name),
      country: t(raw.country),
      city: t(raw.city),
      zip: t(raw.zip),
      email: t(raw.email),
      product: t(raw.product),
      quantity: typeof raw?.quantity === 'string' ? Number(raw.quantity) || raw.quantity : raw.quantity,
      payment: t(raw.payment),
      cardExpiry: t(raw.cardExpiry),
      cardCvv: t(raw.cardCvv),
      cardName: t(raw.cardName),
      comments: (raw.comments ?? '').toString(),
    };

    const errors = this.validateOrder(order);
    return { order, errors };
  }
}

export type OrderDto = {
  name: string;
  country: string;
  city: string;
  zip: string;
  email: string;
  product: string;
  quantity: number | string;
  payment?: string;
  cardExpiry?: string;
  cardCvv?: string;
  cardName?: string;
  comments?: string;
};

function csvEscape(value: string): string {
  const s = String(value ?? '');
  if (/[",\n\r]/.test(s)) {
    return '"' + s.replace(/"/g, '""') + '"';
  }
  return s;
}
