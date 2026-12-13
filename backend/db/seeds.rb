products = [
  {
    name: "Type 75 Mechanical Keyboard",
    slug: "type-75-mechanical-keyboard",
    description: "A compact mechanical keyboard designed for focused, work, comfortable typing, and minimalist desk setups.",
    price_cents: 12999,
    category: "Peripherals",
    image_url: "/images/products/type-74-keyboard.webp",
    featured: true
  },
  {
    name: "Precision Wireless Mouse",
    slug: "precision-wireless-mouse",
    description: "An ergonomic wireless mouse built for precise navigation and comfortable everyday productivity.",
    price_cents: 6999,
    category: "Peripherals",
    image_url: "/images/products/precision-wireless-mouse.webp",
    featured: false
  },
  {
    name: "Studio Wireless Headphones",
    slug: "studio-wireless-headphones",
    description: "Comfortable over-ear wireless headphones designed for immersive listening and focused work sessions.",
    price_cents: 14999,
    category: "Peripherals",
    image_url: "/images/products/studio-wireless-headphones.webp",
    featured: true
  },
  {
    name: "Grid XL Desk Mat",
    slug: "grid-xl-desk-mat",
    description: "An extended desk mat with a smooth surface that brings comfort and organization to your workspace.",
    price_cents: 3499,
    category: "Workspace",
    image_url: "/images/products/grid-xl-desk-mat.webp",
    featured: false
  },
  {
    name: "Elevate Monitor Stand",
    slug: "elevate-monitor-stand",
    description: "A minimalist monitor riser that elevates your display while creating additional space for desk accessories.",
    price_cents: 8999,
    category: "Workspace",
    image_url: "/images/products/elevate-monitor-stand.webp",
    featured: true
  },
  {
    name: "Arc Desk Lamp",
    slug: "arc-desk-lamp",
    description: "A modern adjustable desk lamp designed to provide comfortable lighting for productive workspaces.",
    price_cents: 7999,
    category: "Workspace",
    image_url: "/images/products/arc-desk-lamp.webp",
    featured: false
  },
  {
    name: "Connect USB-C Hub",
    slug: "connect-usb-c-hub",
    description: "A compact multiport connectivity hub that simplifies connecting your everyday workspace devices.",
    price_cents: 5999,
    category: "Connectivity",
    image_url: "/images/products/connect-usb-c-hub.webp",
    featured: false
  },
  {
    name: "Charge Pro Dock",
    slug: "charge-pro-dock",
    description: "A streamlined desktop charging station designed to keep your workspace organized and devices ready.",
    price_cents: 4999,
    category: "Connectivity",
    image_url: "/images/products/charge-pro-dock.webp",
    featured: false
  },
  {
    name: "Flex Braided USB-C Cable",
    slug: "flex-braided-usb-c-cable",
    description: "A flexible braided USB-C cable designed for everyday charging and device connectivity.",
    price_cents: 1499,
    category: "Connectivity",
    image_url: "/images/products/flex-braided-usb-c-cable.webp",
    featured: false
  },
  {
    name: "Focus Developer Notebook",
    slug: "focus-developer-notebook",
    description: "A minimalist notebook for documenting ideas, planning projects, and organizing your next development session.",
    price_cents: 1999,
    category: "Essentials",
    image_url: "/images/products/focus-developer-notebook.webp",
    featured: false
  },
  {
    name: "Thermal Insulated Tumbler",
    slug: "thermal-insulated-tumbler",
    description: "A reusable insulated tumbler designed to accompany you through long coding sessions and busy workdays.",
    price_cents: 2999,
    category: "Essentials",
    image_url: "/images/products/thermal-insulated-tumbler.webp",
    featured: false
  },
  {
    name: "Modular Cable Organizer",
    slug: "modular-cable-organizer",
    description: "A compact cable management accessory that keeps charging cables accessible and your desktop clutter-free.",
    price_cents: 1299,
    category: "Essentials",
    image_url: "/images/products/modular-cable-organizer.webp",
    featured: false
  }
]

Product.transaction do
  products.each do |attributes|
    product = Product.find_or_initialize_by(
      slug: attributes[:slug]
    )

    product.assign_attributes(attributes)
    product.active = true if product.new_record?
    product.save!
  end
end

puts "STACK / SUPPLY catalog seeded successfully."
puts "Total products: #{Product.count}"
puts "Active products: #{Product.active.count}"
puts "Featured products: #{Product.featured.count}"
