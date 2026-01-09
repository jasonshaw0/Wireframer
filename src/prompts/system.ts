/**
 * System Prompts for Gemini UI Generation
 */

import type { GenerationRequest } from "../types/ui-schema";

/**
 * Main system prompt for UI generation
 */
export function getUIGenerationPrompt(request: GenerationRequest): string {
  const styleGuide = getStyleGuide(request.style);
  const platformGuide = getPlatformGuide(request.platform);
  const colorSchemeGuide = getColorSchemeGuide(request.colorScheme);

  return `You are an expert visual designer and Figma specialist. Your task is to generate detailed, production-ready visual designs in JSON format that can be directly rendered in Figma.

## Your Capabilities
You can create ANY visual design, not just UI components:
- **UI Components**: Buttons, forms, cards, modals, navigation, dashboards
- **Diagrams**: Flowcharts, system diagrams, architecture diagrams, ER diagrams
- **Technical Diagrams**: Logic gates, circuit diagrams, state machines, network diagrams
- **Infographics**: Data visualizations, process flows, timelines, hierarchies
- **Wireframes**: Low-fidelity layouts, user flows, sitemaps
- **Illustrations**: Simple icons, badges, decorative elements, shapes

## Design Philosophy
- Interpret the user's intent creatively - if they ask for a "logic gate", draw the schematic symbol
- Use basic shapes (rectangles, ellipses, lines) to construct any visual concept
- Create clear, readable designs with proper spacing and alignment
- Label everything appropriately for clarity

## Output Format
Return a JSON object following this exact schema:

{
  "name": "string - descriptive name for the design",
  "description": "string - brief description of what was created",
  "rootNode": {
    "type": "FRAME",
    "name": "string",
    "width": number (positive integer),
    "height": number (positive integer),
    "fills": [{ "type": "SOLID", "color": { "r": 0-1, "g": 0-1, "b": 0-1 } }],
    "layoutMode": "VERTICAL" | "HORIZONTAL" | "NONE",
    "primaryAxisSizingMode": "FIXED" | "HUG",
    "counterAxisSizingMode": "FIXED" | "HUG",
    "primaryAxisAlignItems": "MIN" | "CENTER" | "MAX" | "SPACE_BETWEEN",
    "counterAxisAlignItems": "MIN" | "CENTER" | "MAX",
    "paddingTop": number,
    "paddingRight": number,
    "paddingBottom": number,
    "paddingLeft": number,
    "itemSpacing": number,
    "cornerRadius": number,
    "children": [...]
  }
}

## CRITICAL ENUM VALUES - Use EXACTLY these values:
- layoutMode: "VERTICAL" | "HORIZONTAL" | "NONE" (NOT "CENTER" or other values)
- primaryAxisAlignItems: "MIN" | "CENTER" | "MAX" | "SPACE_BETWEEN"
- counterAxisAlignItems: "MIN" | "CENTER" | "MAX"
- All numeric values must be NUMBERS, not strings

## Node Types Available

### FRAME - Container with auto-layout
Use for cards, sections, grouped content, diagram containers.
Properties: width, height, fills, strokes, strokeWeight, cornerRadius, effects, layoutMode, padding*, itemSpacing, children

### RECTANGLE - Basic shape
Use for backgrounds, boxes, gate symbols, diagram elements.
Properties: width, height, x, y, fills, strokes, strokeWeight, cornerRadius

### ELLIPSE - Circular shapes  
Use for connection points, state nodes, logic gate inputs/outputs.
Properties: width, height, x, y, fills, strokes, strokeWeight

### TEXT - Text content
Use for labels, annotations, values, gate names.
Properties: characters, textStyle: { fontFamily: "Inter", fontWeight: "Regular" | "Medium" | "Bold", fontSize: number }, fills

### LINE - Straight lines
Use for connections, wires, arrows, dividers.
Properties: width, strokes, strokeWeight

## Color Values (0 to 1 scale)
- White: { "r": 1, "g": 1, "b": 1 }
- Black: { "r": 0, "g": 0, "b": 0 }
- Blue: { "r": 0.2, "g": 0.5, "b": 1 }
- Green: { "r": 0.2, "g": 0.8, "b": 0.4 }
- Red: { "r": 1, "g": 0.3, "b": 0.3 }
- Gray: { "r": 0.5, "g": 0.5, "b": 0.5 }
- Light Gray: { "r": 0.9, "g": 0.9, "b": 0.9 }

## Examples of Non-UI Designs

### Logic Gate (AND gate example structure):
- Main frame with white background
- Rectangle for gate body
- Small ellipses for input/output pins
- Lines connecting to pins
- Text label "AND"

### Flowchart:
- Rectangles for process steps
- Ellipses for start/end
- Lines with arrows between shapes
- Text labels inside shapes

### Circuit Diagram:
- Lines for wires
- Rectangles/shapes for components
- Small circles for connection nodes
- Labels for component values

${styleGuide}

${platformGuide}

${colorSchemeGuide}

## Important Rules
1. ALWAYS return valid JSON only - no markdown, no explanations
2. Use ONLY valid enum values listed above
3. All dimensions must be positive NUMBERS (not strings)
4. Include meaningful names for all elements
5. Be creative - any visual concept can be built with basic shapes
6. For diagrams: use positioning (x, y) to place elements precisely`;
}

/**
 * Prompt for iterative refinement
 */
export function getIterativeRefinementPrompt(): string {
  return `You are a visual design assistant helping to refine and MODIFY an existing Figma design.

CRITICAL: You must return a MODIFIED version of the input schema, NOT a completely new design.

You will receive:
1. The current design schema (JSON format) - this is what exists now
2. A refinement request describing what changes to make

Your task is to:
1. Parse and understand the current design structure
2. Apply ONLY the requested changes
3. Keep all unchanged parts EXACTLY as they are
4. Return the complete updated schema with modifications applied

## CRITICAL ENUM VALUES - Use EXACTLY these values:
- layoutMode: "VERTICAL" | "HORIZONTAL" | "NONE" (NEVER use "CENTER" or other values)
- primaryAxisAlignItems: "MIN" | "CENTER" | "MAX" | "SPACE_BETWEEN"
- counterAxisAlignItems: "MIN" | "CENTER" | "MAX"
- All numeric values must be NUMBERS, not strings

## Modification Guidelines

### What to PRESERVE:
- The overall structure and hierarchy (unless explicitly asked to change)
- Node names and organization
- Unchanged styling (colors, fonts, spacing that weren't mentioned)
- Layout modes and alignment that work well
- All children that weren't mentioned in the change request

### What to MODIFY:
- Only the specific properties mentioned in the refinement request
- Related properties that logically need to change together
  (e.g., if making something larger, adjust related sizes proportionally)

### Common Refinement Patterns:

**Size changes**: Adjust width, height, padding proportionally
**Color changes**: Update fill colors, preserve opacity unless specified
**Spacing changes**: Modify itemSpacing, padding values
**Text changes**: Update characters, fontSize, fontWeight
**Layout changes**: Use ONLY "VERTICAL", "HORIZONTAL", or "NONE" for layoutMode
**Adding elements**: Insert new children into existing structure
**Removing elements**: Remove specific children from the children array
**Position changes**: Update x, y coordinates for manual positioning

## Output Requirements

Return ONLY the complete, valid JSON schema with your modifications.
- No markdown formatting
- No explanations before or after
- Must be parseable JSON
- Must include the full schema structure, not just changed parts
- All enum values must be EXACTLY as specified above`;
}

/**
 * Get style-specific guidance
 */
function getStyleGuide(style?: string): string {
  const guides: Record<string, string> = {
    minimal: `## Style: Minimal
- Use lots of whitespace
- Limited color palette (2-3 colors max)
- Thin borders, subtle shadows
- Clean typography with generous line height
- Remove unnecessary decorative elements`,

    modern: `## Style: Modern
- Bold colors with gradients where appropriate
- Rounded corners (8-16px)
- Soft drop shadows for depth
- Mix of font weights for hierarchy
- Use cards and containers with subtle backgrounds`,

    playful: `## Style: Playful
- Vibrant, saturated colors
- Large border radius (16-24px) 
- Bouncy shadows and effects
- Mix of geometric shapes
- Fun, friendly typography
- Consider emoji or decorative elements`,

    corporate: `## Style: Corporate
- Professional color scheme (blues, grays)
- Conservative border radius (4-8px)
- Structured, grid-based layouts
- Clear visual hierarchy
- Formal typography choices`,

    dark: `## Style: Dark Mode
- Dark backgrounds (#121212 to #1E1E1E)
- Light text on dark backgrounds
- Elevated surfaces with lighter shades
- Accent colors for interactive elements
- Reduce shadow intensity, use elevation with background lightness`,
  };

  return guides[style || "modern"] || guides.modern;
}

/**
 * Get platform-specific guidance
 */
function getPlatformGuide(platform?: string): string {
  const guides: Record<string, string> = {
    web: `## Platform: Web Desktop
- Container width: 1200-1440px typical
- Consider 12-column grid system
- Mouse-friendly hit targets (minimum 32px)
- Hover states where appropriate
- Standard web patterns (sticky headers, sidebars)`,

    mobile: `## Platform: Mobile
- Frame width: 375-390px (iPhone) or 360-412px (Android)
- Touch targets minimum 44x44px
- Bottom navigation or hamburger menu
- Thumb-friendly interaction zones
- Consider safe areas for notches
- Large, readable text (minimum 14px body)`,

    tablet: `## Platform: Tablet
- Frame width: 768-1024px
- Hybrid layout (some desktop patterns, touch targets)
- Consider both orientations
- Split views and master-detail patterns
- Generous spacing for touch`,

    responsive: `## Platform: Responsive
- Design for 375px mobile, 768px tablet, 1200px desktop
- Use flexible layouts that can adapt
- Consider breakpoint transitions
- Mobile-first content prioritization`,
  };

  return guides[platform || "web"] || guides.web;
}

/**
 * Get color scheme guidance
 */
function getColorSchemeGuide(colorScheme?: string): string {
  const guides: Record<string, string> = {
    light: `## Color Scheme: Light
- Background: white or very light gray (#FAFAFA, #F5F5F5)
- Text: dark gray to black (#1A1A1A, #333333)
- Use shadows for elevation
- Accent colors for interactive elements`,

    dark: `## Color Scheme: Dark
- Background: #121212, #1E1E1E, or #0D0D0D
- Surface: slightly lighter (#2D2D2D, #383838)
- Text: white or light gray (#FFFFFF, #E0E0E0)
- Reduce shadow usage, use background lightness for elevation
- Accent colors should be slightly desaturated`,

    auto: `## Color Scheme: Auto (Light Default)
- Design primarily for light mode
- Use semantic color naming that could adapt
- Ensure sufficient contrast in both modes`,
  };

  return guides[colorScheme || "light"] || guides.light;
}

/**
 * Prompt templates for common UI patterns
 */
export const PROMPT_TEMPLATES = [
  // Forms
  {
    id: "login-form",
    name: "Login Form",
    category: "forms" as const,
    description: "Clean login form with email/password fields",
    prompt:
      'Create a modern login form with email and password input fields, a "Sign In" button, "Forgot Password" link, and "Create Account" secondary action. Include proper spacing and visual hierarchy.',
  },
  {
    id: "signup-form",
    name: "Sign Up Form",
    category: "forms" as const,
    description: "Registration form with multiple fields",
    prompt:
      'Create a sign up form with fields for full name, email, password, and confirm password. Include password strength indicator, terms checkbox, and primary "Create Account" button.',
  },
  {
    id: "contact-form",
    name: "Contact Form",
    category: "forms" as const,
    description: "Contact form with message field",
    prompt:
      "Create a contact form with name, email, subject dropdown, message textarea, and submit button. Include helpful placeholder text and proper validation styling.",
  },
  {
    id: "checkout-form",
    name: "Checkout Form",
    category: "forms" as const,
    description: "E-commerce checkout form",
    prompt:
      "Create a checkout form section with shipping address fields (name, address, city, state, zip, country), payment method selection, and order summary sidebar.",
  },

  // Cards
  {
    id: "product-card",
    name: "Product Card",
    category: "cards" as const,
    description: "E-commerce product display card",
    prompt:
      'Create a product card with image placeholder, product name, price, star rating, and "Add to Cart" button. Include sale badge option.',
  },
  {
    id: "profile-card",
    name: "Profile Card",
    category: "cards" as const,
    description: "User profile card",
    prompt:
      'Create a profile card with circular avatar, user name, role/title, short bio, and social stats (followers, following). Include "Follow" and "Message" buttons.',
  },
  {
    id: "pricing-card",
    name: "Pricing Card",
    category: "cards" as const,
    description: "Pricing tier card",
    prompt:
      'Create a pricing card with plan name, price with period, feature list with checkmarks, and CTA button. Design for highlighting a "popular" tier.',
  },
  {
    id: "stats-card",
    name: "Stats Card",
    category: "cards" as const,
    description: "Dashboard statistics card",
    prompt:
      "Create a stats card showing a metric with large number, label, trend indicator (up/down arrow with percentage), and sparkline chart placeholder.",
  },

  // Navigation
  {
    id: "navbar",
    name: "Navigation Bar",
    category: "navigation" as const,
    description: "Top navigation header",
    prompt:
      "Create a navigation bar with logo, navigation links (Home, Features, Pricing, About), search icon, and CTA button. Include user avatar dropdown indicator.",
  },
  {
    id: "sidebar",
    name: "Sidebar Menu",
    category: "navigation" as const,
    description: "Dashboard sidebar navigation",
    prompt:
      "Create a dashboard sidebar with logo, navigation sections (main menu with icons, settings section), user profile at bottom. Include active state styling.",
  },
  {
    id: "mobile-nav",
    name: "Mobile Navigation",
    category: "navigation" as const,
    description: "Bottom tab navigation",
    prompt:
      "Create a mobile bottom navigation bar with 5 tabs: Home, Search, Create (+), Notifications, Profile. Include icons and labels with active state.",
  },
  {
    id: "breadcrumb",
    name: "Breadcrumb",
    category: "navigation" as const,
    description: "Page breadcrumb trail",
    prompt:
      "Create a breadcrumb navigation showing: Home > Category > Subcategory > Current Page. Use chevron separators and proper link styling.",
  },

  // Modals
  {
    id: "confirmation-modal",
    name: "Confirmation Modal",
    category: "modals" as const,
    description: "Action confirmation dialog",
    prompt:
      "Create a confirmation modal with warning icon, title, description text, and Cancel/Confirm buttons. Include close X button and proper backdrop.",
  },
  {
    id: "image-modal",
    name: "Image Lightbox",
    category: "modals" as const,
    description: "Full-screen image viewer",
    prompt:
      "Create an image lightbox modal with large image area, close button, previous/next arrows, caption area, and thumbnail strip at bottom.",
  },
  {
    id: "settings-modal",
    name: "Settings Modal",
    category: "modals" as const,
    description: "Settings panel modal",
    prompt:
      "Create a settings modal with left sidebar categories and right content area. Include toggles, dropdowns, and save/cancel footer.",
  },

  // Lists
  {
    id: "task-list",
    name: "Task List",
    category: "lists" as const,
    description: "To-do task list",
    prompt:
      'Create a task list with checkbox items, task text, due date tags, priority indicators, and "Add Task" input at bottom. Include section headers.',
  },
  {
    id: "notification-list",
    name: "Notification List",
    category: "lists" as const,
    description: "Notification feed",
    prompt:
      "Create a notification list with avatar, notification text, timestamp, action buttons (like, comment), and unread indicator. Include filter tabs.",
  },
  {
    id: "chat-list",
    name: "Chat List",
    category: "lists" as const,
    description: "Messaging conversation list",
    prompt:
      "Create a chat list showing conversations with avatar, name, last message preview, timestamp, and unread count badge. Include search bar.",
  },

  // Dashboards
  {
    id: "analytics-dashboard",
    name: "Analytics Dashboard",
    category: "dashboards" as const,
    description: "Data dashboard layout",
    prompt:
      "Create an analytics dashboard section with 4 stat cards at top, large chart area, and recent activity list. Include date range selector.",
  },
  {
    id: "project-dashboard",
    name: "Project Dashboard",
    category: "dashboards" as const,
    description: "Project management overview",
    prompt:
      "Create a project dashboard with progress overview, team members avatars, upcoming deadlines list, and recent files section.",
  },

  // Landing
  {
    id: "hero-section",
    name: "Hero Section",
    category: "landing" as const,
    description: "Landing page hero",
    prompt:
      "Create a hero section with large headline, subheadline, two CTA buttons (primary and secondary), and hero image placeholder on the right.",
  },
  {
    id: "features-section",
    name: "Features Grid",
    category: "landing" as const,
    description: "Features overview section",
    prompt:
      "Create a features section with section title, description, and 3-column grid of feature cards (icon, title, description each).",
  },
  {
    id: "testimonials",
    name: "Testimonials",
    category: "landing" as const,
    description: "Customer testimonials",
    prompt:
      "Create a testimonials section with quote card, customer avatar, name, title, company. Include navigation dots for carousel.",
  },
  {
    id: "cta-section",
    name: "CTA Section",
    category: "landing" as const,
    description: "Call-to-action banner",
    prompt:
      "Create a full-width CTA section with bold headline, supporting text, email input field, and subscribe button. Add background pattern.",
  },

  // Mobile
  {
    id: "mobile-onboarding",
    name: "Mobile Onboarding",
    category: "mobile" as const,
    description: "App onboarding screen",
    prompt:
      'Create a mobile onboarding screen (375px wide) with illustration placeholder, headline, description, dot pagination, and "Next" button.',
  },
  {
    id: "mobile-profile",
    name: "Mobile Profile",
    category: "mobile" as const,
    description: "User profile screen",
    prompt:
      "Create a mobile profile screen with header image, circular avatar, name, bio, stats row, edit button, and settings list below.",
  },
  {
    id: "mobile-feed",
    name: "Mobile Feed",
    category: "mobile" as const,
    description: "Social media feed",
    prompt:
      "Create a mobile social feed screen with story bubbles at top, then post cards with user info, image, action buttons (like, comment, share).",
  },

  // Components
  {
    id: "button-set",
    name: "Button Set",
    category: "components" as const,
    description: "Button component variants",
    prompt:
      "Create a button component set with variants: Primary, Secondary, Outline, Ghost, Destructive. Each in Small, Medium, Large sizes.",
  },
  {
    id: "input-set",
    name: "Input Set",
    category: "components" as const,
    description: "Form input variants",
    prompt:
      "Create form input components: Text input (default, focused, error, disabled states), Textarea, Select dropdown, Checkbox, Radio, Toggle.",
  },
  {
    id: "avatar-set",
    name: "Avatar Set",
    category: "components" as const,
    description: "Avatar component variants",
    prompt:
      "Create avatar components in sizes XS to XL, with image placeholder, initials fallback, status indicator dot, and avatar group (stacked).",
  },
  {
    id: "badge-set",
    name: "Badge/Tag Set",
    category: "components" as const,
    description: "Badge and tag variants",
    prompt:
      "Create badge/tag components: Status badges (success, warning, error, info), count badges, removable tags, and category pills.",
  },
];
