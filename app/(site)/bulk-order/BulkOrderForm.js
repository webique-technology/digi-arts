'use client';

import { useState } from 'react';
import { smallImage } from '@/lib/images';
import { apiUrl } from '@/lib/api';
import ProductSearch from './ProductSearch';

const MAX_QTY = 100000;

const EMPTY_FORM = {
  name: '',
  business_name: '',
  phone: '',
  email: '',
  city: '',
  state: '',
  quantity: '',
  message: '',
};

// Mirrors the checks in server/src/routes/publicBulkEnquiries.js
function validate(form) {
  const errors = {};
  const name = form.name.trim();
  const phone = form.phone.replace(/\D/g, '').slice(-10);
  const email = form.email.trim();
  const qty = form.quantity.trim();

  if (!name) errors.name = 'Enter your name.';
  else if (name.length > 100) errors.name = 'Name is too long.';
  if (form.business_name.trim().length > 150) errors.business_name = 'Business name is too long.';
  if (!/^[6-9]\d{9}$/.test(phone)) errors.phone = 'Enter a valid 10-digit mobile number.';
  if (email && (email.length > 200 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))) errors.email = 'Enter a valid email address.';
  if (!form.city.trim()) errors.city = 'Enter your city.';
  else if (form.city.trim().length > 100) errors.city = 'City is too long.';
  if (!form.state.trim()) errors.state = 'Enter your state.';
  else if (form.state.trim().length > 100) errors.state = 'State is too long.';
  if (!/^\d+$/.test(qty) || Number(qty) < 1 || Number(qty) > MAX_QTY) errors.quantity = `Enter a quantity between 1 and ${MAX_QTY}.`;
  if (form.message.trim().length > 2000) errors.message = 'Message must be under 2000 characters.';
  return errors;
}

export default function BulkOrderForm({ selectedProduct: initialProduct }) {
  const [selectedProduct, setSelectedProduct] = useState(initialProduct);
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  function handleChange(e) {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]: value,
    }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  const fieldProps = (name) => ({
    id: `bulk-${name}`,
    name,
    value: form[name],
    onChange: handleChange,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? `bulk-${name}-error` : undefined,
  });

  const fieldError = (name) =>
    errors[name] && (
      <small className="bulk-order__error" id={`bulk-${name}-error`}>
        {errors[name]}
      </small>
    );

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError('');

    const nextErrors = validate(form);
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) return;

    setSubmitting(true);

    try {
      const response = await fetch(apiUrl('/bulk-enquiries'), {
        credentials: 'include',
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: form.name.trim(),
          business_name: form.business_name.trim(),
          phone: form.phone.trim(),
          email: form.email.trim(),
          city: form.city.trim(),
          state: form.state.trim(),
          quantity: form.quantity.trim(),
          message: form.message.trim(),
          product: selectedProduct?.id || null,
        }),
      });

      const result = await response.json().catch(() => ({}));

      if (!response.ok || result.success === false) {
        if (response.status === 422 && result.data) setErrors(result.data);
        throw new Error(result.message || 'Something went wrong.');
      }

      setForm(EMPTY_FORM);
      setSubmitted(true);
    } catch (error) {
      setFormError(error.message || 'Unable to submit enquiry.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="bulk-order">
      <div className="bulk-order__header">
        <span>WHOLESALE & BULK ORDERS</span>
        <h1>Looking for Bulk Orders?</h1>
        <p>
          Share your requirements with us. Our team will contact you
          with the best available quotation.
        </p>
      </div>

      {selectedProduct && (
        <div className="bulk-order__product">
          {selectedProduct.image && (
            <img
              src={selectedProduct.image}
              alt={selectedProduct.title}
            />
          )}

          <div>
            <small>SELECTED PRODUCT</small>
            <h3>{selectedProduct.title}</h3>
            {selectedProduct.sku && <p>SKU: {selectedProduct.sku}</p>}
          </div>
          {!submitted && (
            <button type="button" className="bulk-order__remove" onClick={() => setSelectedProduct(null)}>
              Remove
            </button>
          )}
        </div>
      )}

      {submitted ? (
        <div className="bulk-order__form bulk-order__success" role="status">
          <h2>Thank you!</h2>
          <p>
            Your bulk enquiry has been received. Our team will contact
            you shortly with the best available quotation.
          </p>
          <button
            type="button"
            className="btn btn--outline"
            onClick={() => setSubmitted(false)}
          >
            Submit another enquiry
          </button>
        </div>
      ) : (
        <form className="bulk-order__form" onSubmit={handleSubmit} noValidate>
          <h2>Your Details</h2>

          {(formError || errors.product) && (
            <div className="alert alert--error" role="alert">
              {errors.product || formError}
            </div>
          )}

          {!selectedProduct && (
            <div className="bulk-order__field">
              <label htmlFor="bulk-product">Product (optional)</label>
              <ProductSearch
                onSelect={(p) =>
                  setSelectedProduct({
                    id: p.id,
                    slug: p.slug,
                    title: p.title,
                    sku: p.sku || '',
                    image: p.primary_image ? smallImage(p.primary_image, p.primary_image_variants) : '',
                  })
                }
              />
              <small className="bulk-order__hint">
                Pick one product, or list several in Additional Requirements below.
              </small>
            </div>
          )}

          <div className="bulk-order__grid">
            <div className="bulk-order__field">
              <label htmlFor="bulk-name">Full Name *</label>
              <input
                type="text"
                {...fieldProps('name')}
                placeholder="Enter your name"
                autoComplete="name"
                maxLength={100}
                required
              />
              {fieldError('name')}
            </div>

            <div className="bulk-order__field">
              <label htmlFor="bulk-business_name">Business / Company Name</label>
              <input
                type="text"
                {...fieldProps('business_name')}
                placeholder="Enter business name"
                autoComplete="organization"
                maxLength={150}
              />
              {fieldError('business_name')}
            </div>

            <div className="bulk-order__field">
              <label htmlFor="bulk-phone">Mobile Number *</label>
              <input
                type="tel"
                {...fieldProps('phone')}
                placeholder="Enter mobile number"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={10}
                required
              />
              {fieldError('phone')}
            </div>

            <div className="bulk-order__field">
              <label htmlFor="bulk-email">Email Address</label>
              <input
                type="email"
                {...fieldProps('email')}
                placeholder="Enter email address"
                autoComplete="email"
              />
              {fieldError('email')}
            </div>

            <div className="bulk-order__field">
              <label htmlFor="bulk-city">City *</label>
              <input
                type="text"
                {...fieldProps('city')}
                placeholder="Enter city"
                autoComplete="address-level2"
                maxLength={100}
                required
              />
              {fieldError('city')}
            </div>

            <div className="bulk-order__field">
              <label htmlFor="bulk-state">State *</label>
              <input
                type="text"
                {...fieldProps('state')}
                placeholder="Enter state"
                autoComplete="address-level1"
                maxLength={100}
                required
              />
              {fieldError('state')}
            </div>

            <div className="bulk-order__field">
              <label htmlFor="bulk-quantity">Required Quantity *</label>
              <input
                type="number"
                {...fieldProps('quantity')}
                placeholder="Enter quantity"
                min="1"
                max={MAX_QTY}
                step="1"
                required
              />
              {fieldError('quantity')}
            </div>
          </div>

          <div className="bulk-order__field">
            <label htmlFor="bulk-message">Additional Requirements</label>
            <textarea
              {...fieldProps('message')}
              placeholder="Tell us about your requirements..."
              rows={4}
              maxLength={2000}
            />
            {fieldError('message')}
          </div>

          <button
            type="submit"
            className="btn btn--primary"
            disabled={submitting}
          >
            {submitting ? 'Submitting...' : 'Submit Bulk Enquiry'}
          </button>
        </form>
      )}
    </section>
  );
}
