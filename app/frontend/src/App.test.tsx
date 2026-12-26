import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { App } from './App';
import { finishLogin, getToken, loginPageUrl, safePath, setToken } from './auth';
import { CartProvider } from './cart';

const mug = {
  id: 7, name: 'Coffee Mug', description: 'A mug', category: 'Home', emoji: '☕', priceCents: 1450, inStock: true,
};
const order = {
  id: 'abc', customerName: 'Test User', totalCents: 2900, createdAt: '2026-01-01',
  items: [{ productId: 7, name: 'Coffee Mug', emoji: '☕', quantity: 2, unitPriceCents: 1450 }],
};

const fetchMock = vi.fn();
const json = (body: unknown, status = 200) => Promise.resolve(new Response(JSON.stringify(body), { status }));

function open(path = '/') {
  render(
    <MemoryRouter initialEntries={[path]}>
      <CartProvider>
        <App />
      </CartProvider>
    </MemoryRouter>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  fetchMock.mockReset();
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(cleanup);

it('shows products from the API', async () => {
  fetchMock.mockImplementation(() => json([mug]));
  open();
  expect(screen.getByRole('status').textContent).toContain('Loading');
  expect(await screen.findByText('Coffee Mug')).toBeTruthy();
  expect(fetchMock.mock.calls[0]?.[0]).toBe('/api/products');
});

it('shows an error, and loads again after "Try again"', async () => {
  fetchMock.mockImplementationOnce(() => json({ error: 'Database is away' }, 500));
  open();
  expect(await screen.findByText('Database is away')).toBeTruthy();
  fetchMock.mockImplementation(() => json([mug]));
  fireEvent.click(screen.getByText('Try again'));
  expect(await screen.findByText('Coffee Mug')).toBeTruthy();
});

it('changes the quantity and removes products from the cart', () => {
  localStorage.setItem('eshop-cart', JSON.stringify([{ product: mug, quantity: 1 }]));
  open('/cart');
  fireEvent.click(screen.getByLabelText('One more'));
  expect(screen.getAllByText('$29.00').length).toBeGreaterThan(0);
  fireEvent.click(screen.getByLabelText('Remove Coffee Mug'));
  expect(screen.getByText('Your cart is empty')).toBeTruthy();
});

it('places an order without sending prices, and empties the cart', async () => {
  localStorage.setItem('eshop-cart', JSON.stringify([{ product: mug, quantity: 2 }]));
  setToken('demo-anna');
  fetchMock.mockImplementation(() => json(order));
  open('/checkout');
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Test User' } });
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'test@example.com' } });
  fireEvent.change(screen.getByLabelText('Address'), { target: { value: '1 Test Street' } });
  fireEvent.submit(screen.getByLabelText('Name').closest('form')!);

  expect(await screen.findByText('Thank you, Test User')).toBeTruthy();
  expect(JSON.parse(fetchMock.mock.calls[0]?.[1].body).items).toEqual([{ productId: 7, quantity: 2 }]);
  expect(fetchMock.mock.calls[0]?.[1].headers.get('Authorization')).toBe('Bearer demo-anna');
  await waitFor(() => expect(localStorage.getItem('eshop-cart')).toBe('[]'));
});

it('asks for a login before the checkout, then continues there', async () => {
  localStorage.setItem('eshop-cart', JSON.stringify([{ product: mug, quantity: 1 }]));
  fetchMock.mockImplementation(() => json({ login: { mode: 'demo' } }));
  open('/checkout');
  fireEvent.click(await screen.findByText('Log in as demo customer'));
  expect(await screen.findByRole('heading', { name: 'Checkout' })).toBeTruthy();
});

it('goes back to the login when the backend refuses the token', async () => {
  setToken('demo-old');
  fetchMock.mockImplementation((path: string) =>
    path === '/api/config' ? json({ login: { mode: 'demo' } }) : json({ error: 'Please log in again' }, 401),
  );
  open('/orders');
  expect(await screen.findByText('Log in as demo customer')).toBeTruthy();
  expect(getToken()).toBeNull();
});

it('says so when the login is not set up', async () => {
  fetchMock.mockImplementation(() => json({ login: null }));
  open('/login');
  expect(await screen.findByText(/not set up yet/)).toBeTruthy();
});

it('logs in with Cognito: only the hash leaves the browser first, then the code becomes a token', async () => {
  const url = new URL(await loginPageUrl({ clientId: 'shop', domain: 'login.example' }, '/checkout'));
  const { verifier } = JSON.parse(sessionStorage.getItem('eshop-login')!);
  expect(url.href).not.toContain(verifier);
  expect(url.searchParams.get('code_challenge')).toHaveLength(43);

  fetchMock.mockImplementation(() => json({ access_token: 'real-token', expires_in: 3600 }));
  expect(await finishLogin(`?code=abc&state=${url.searchParams.get('state')}`)).toBe('/checkout');
  expect(fetchMock.mock.calls[0]?.[0]).toBe('https://login.example/oauth2/token');
  expect(fetchMock.mock.calls[0]?.[1].body.get('code_verifier')).toBe(verifier);
  expect(getToken()).toBe('real-token');
});

it('refuses a login that this browser did not start', async () => {
  await loginPageUrl({ clientId: 'shop', domain: 'login.example' }, '/');
  await expect(finishLogin('?code=abc&state=wrong')).rejects.toThrow('did not work');
  expect(fetchMock).not.toHaveBeenCalled();
});

it('forgets an old token, and never sends people to another website', () => {
  setToken('demo-anna', -1);
  expect(getToken()).toBeNull();
  expect(safePath('/cart')).toBe('/cart');
  expect(safePath('//evil.example')).toBe('/');
  expect(safePath('https://evil.example')).toBe('/');
});
