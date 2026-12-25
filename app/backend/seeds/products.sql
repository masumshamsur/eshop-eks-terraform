-- Runs on every start. ON CONFLICT DO NOTHING makes that safe: existing products stay as they are.
INSERT INTO products (name, description, category, emoji, price_cents, stock) VALUES
  ('Wireless Headphones', 'Over-ear headphones with a soft headband and 30 hours of battery life.', 'Electronics', '🎧', 7999, 500),
  ('Mechanical Keyboard', 'Compact keyboard with quiet switches and a solid aluminium frame.',      'Electronics', '⌨️', 8950, 500),
  ('Smart Watch',         'Tracks steps, sleep and heart rate. Water resistant to 50 metres.',      'Electronics', '⌚', 12900, 500),
  ('Running Shoes',       'Light shoes with a cushioned sole for daily runs on the road.',          'Fashion',     '👟', 6500, 500),
  ('Canvas Backpack',     '20 litre backpack with a padded laptop sleeve and two side pockets.',    'Fashion',     '🎒', 5400, 500),
  ('Sunglasses',          'Classic frame with polarised lenses and full UV protection.',            'Fashion',     '🕶️', 3999, 500),
  ('Coffee Mug',          'Stoneware mug, 350 ml. Safe for the dishwasher and the microwave.',      'Home',        '☕', 1450, 500),
  ('Desk Lamp',           'Dimmable LED lamp with a flexible neck and a warm evening mode.',        'Home',        '💡', 3200, 500),
  ('Potted Plant',        'Easy-care green plant in a ceramic pot. Needs water once a week.',       'Home',        '🪴', 2275, 500)
ON CONFLICT (name) DO NOTHING;
