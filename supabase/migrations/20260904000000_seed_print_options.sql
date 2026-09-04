/* Seed the default print choices shown on each photo detail page. */

INSERT INTO frames (slug, name, description, price_modifier, sort_order)
VALUES
  ('natural-oak', 'Natural Oak', 'Warm solid oak frame', 20, 1),
  ('matte-black', 'Matte Black', 'Minimal black wood frame', 25, 2),
  ('brushed-metal', 'Brushed Metal', 'Contemporary aluminum frame', 35, 3)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO print_sizes (label, width_cm, height_cm, width_in, height_in, price_modifier, sort_order)
VALUES
  ('Small', 30, 40, 12, 16, 0, 1),
  ('Medium', 50, 70, 20, 28, 25, 2),
  ('Large', 70, 100, 28, 40, 60, 3)
ON CONFLICT DO NOTHING;