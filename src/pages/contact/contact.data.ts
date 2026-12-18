/**
 * Contact page content — structure and copy from the client's mockup
 * (trustfort-services-mockup…/contact), styled in the site's own design language.
 */

export const CONTACT = {
  phone: '+91 96169 15555',
  phoneHref: 'tel:+919616915555',
  whatsappHref: 'https://wa.me/919616915555',
  email: 'enquiry@trustfort.in',
  office: ['B-5/434, Viraj Khand,', 'Gomati Nagar, Lucknow'],
  hours: '11:00 AM–6:00 PM (IST)',
}

/** Largest single upload accepted by the forms (shown to visitors and checked before sending). */
export const MAX_FILE_MB = 10

export type FieldType = 'text' | 'email' | 'tel' | 'url' | 'number' | 'date' | 'select' | 'textarea' | 'file'

export interface Field {
  name: string
  label: string
  type: FieldType
  required?: boolean
  placeholder?: string
  /** select options; `prompt` adds an empty first choice ("Select …") */
  options?: string[]
  prompt?: string
  accept?: string
  multiple?: boolean
  hint?: string
  /** spans both columns */
  wide?: boolean
  autoComplete?: string
}

export type PathId = 'project' | 'vendor' | 'career'

export interface ContactPath {
  id: PathId
  number: string
  eyebrow: string
  title: string
  description: string
  cta: string
  form: {
    eyebrow: string
    heading: string
    intro: string
    fields: Field[]
    consent: string
    submit: string
    /** email subject prefix */
    subject: string
  }
}

const fileHint = (types: string) => `${types} · max ${MAX_FILE_MB} MB per file.`

export const contactPaths: ContactPath[] = [
  {
    id: 'project',
    number: '01',
    eyebrow: 'Business enquiries',
    title: 'Start a Project',
    description: 'Events, exhibitions, packaging, merchandise and promotional-product requirements.',
    cta: 'Share your brief',
    form: {
      eyebrow: 'Project enquiry',
      heading: 'Tell us what you need to create.',
      intro: 'Share the objective, location and expected timeline. Fields marked * are required.',
      subject: 'Project enquiry',
      consent: 'I agree to be contacted about this enquiry.',
      submit: 'Submit Project Enquiry',
      fields: [
        { name: 'name', label: 'Full name', type: 'text', required: true, placeholder: 'Your name', autoComplete: 'name' },
        { name: 'company', label: 'Company / organisation', type: 'text', required: true, placeholder: 'Company name', autoComplete: 'organization' },
        { name: 'email', label: 'Work email', type: 'email', required: true, placeholder: 'name@company.com', autoComplete: 'email' },
        { name: 'phone', label: 'Mobile / WhatsApp', type: 'tel', required: true, placeholder: '+91', autoComplete: 'tel' },
        {
          name: 'type',
          label: 'Project type',
          type: 'select',
          required: true,
          prompt: 'Select project type',
          options: [
            'Event Production',
            'MICE / Corporate Event',
            'BTL Activation',
            'Exhibition / Stall Setup',
            'Packaging',
            'Merchandise',
            'Promotional Products',
            'Printing / Fabrication',
            'Other',
          ],
        },
        { name: 'city', label: 'Project city', type: 'text', required: true, placeholder: 'City or multiple locations' },
        { name: 'date', label: 'Tentative date', type: 'date' },
        {
          name: 'budget',
          label: 'Indicative budget',
          type: 'select',
          options: ['Prefer to discuss', 'Below ₹5 lakh', '₹5–15 lakh', '₹15–50 lakh', '₹50 lakh–₹1 crore', 'Above ₹1 crore'],
        },
        { name: 'brief', label: 'Project brief', type: 'textarea', required: true, wide: true, placeholder: 'Objective, audience, scale and key deliverables…' },
        {
          name: 'file',
          label: 'Upload brief or reference files',
          type: 'file',
          wide: true,
          accept: '.pdf,.ppt,.pptx,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png',
          hint: fileHint('PDF, PPTX, DOCX, XLSX, JPG or PNG'),
        },
      ],
    },
  },
  {
    id: 'vendor',
    number: '02',
    eyebrow: 'Partner network',
    title: 'Vendor Registration',
    description: 'Suppliers, fabricators and specialist service partners supporting projects across India.',
    cta: 'Register your company',
    form: {
      eyebrow: 'Vendor registration',
      heading: 'Partner with TrustFort.',
      intro: 'Tell us about your capability, service area and business credentials. Fields marked * are required.',
      subject: 'Vendor registration',
      consent:
        'I confirm that the information provided is correct and understand that registration does not guarantee empanelment or work allocation.',
      submit: 'Submit Vendor Registration',
      fields: [
        { name: 'company', label: 'Company / firm name', type: 'text', required: true, placeholder: 'Registered business name', autoComplete: 'organization' },
        { name: 'contact', label: 'Contact person', type: 'text', required: true, placeholder: 'Full name', autoComplete: 'name' },
        { name: 'email', label: 'Business email', type: 'email', required: true, placeholder: 'name@company.com', autoComplete: 'email' },
        { name: 'phone', label: 'Mobile / WhatsApp', type: 'tel', required: true, placeholder: '+91', autoComplete: 'tel' },
        {
          name: 'category',
          label: 'Vendor category',
          type: 'select',
          required: true,
          prompt: 'Select primary category',
          options: [
            'Event Production',
            'Exhibition / Stall Fabrication',
            'Printing and Branding',
            'Packaging',
            'Merchandise and Corporate Gifts',
            'Audio-Visual and Lighting',
            'Tentage and Furniture',
            'Décor and Florals',
            'Manpower and Promoters',
            'Logistics and Transportation',
            'Photography and Videography',
            'Artists and Entertainment',
            'Travel and Hospitality',
            'Other',
          ],
        },
        { name: 'city', label: 'Base city', type: 'text', required: true, placeholder: 'City' },
        { name: 'coverage', label: 'States / regions served', type: 'text', required: true, placeholder: 'e.g. Uttar Pradesh, North India' },
        { name: 'experience', label: 'Years in business', type: 'number', placeholder: 'Years' },
        { name: 'gst', label: 'GST number', type: 'text', required: true, placeholder: 'GSTIN' },
        { name: 'udyam', label: 'Udyam / MSME number', type: 'text', placeholder: 'If applicable' },
        {
          name: 'capabilities',
          label: 'Capabilities and capacity',
          type: 'textarea',
          required: true,
          wide: true,
          placeholder: 'Services, equipment, production capacity, team strength and notable projects…',
        },
        { name: 'website', label: 'Website / portfolio link', type: 'url', wide: true, placeholder: 'https://' },
        {
          name: 'documents',
          label: 'Company profile and documents',
          type: 'file',
          wide: true,
          multiple: true,
          accept: '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png',
          hint: `Company profile, GST, PAN and supporting documents · max ${MAX_FILE_MB} MB per file.`,
        },
      ],
    },
  },
  {
    id: 'career',
    number: '03',
    eyebrow: 'People & talent',
    title: 'Careers With Us',
    description: 'Full-time roles, internships, freelance assignments and project-based opportunities.',
    cta: 'Introduce yourself',
    form: {
      eyebrow: 'Careers with us',
      heading: 'Build what comes next.',
      intro: 'Introduce yourself for a role, internship, freelance assignment or project-based opportunity.',
      subject: 'Career application',
      consent: 'I agree that TrustFort may review and retain my application for suitable opportunities.',
      submit: 'Submit Career Application',
      fields: [
        { name: 'name', label: 'Full name', type: 'text', required: true, placeholder: 'Your name', autoComplete: 'name' },
        { name: 'phone', label: 'Mobile number', type: 'tel', required: true, placeholder: '+91', autoComplete: 'tel' },
        { name: 'email', label: 'Email address', type: 'email', required: true, placeholder: 'name@email.com', autoComplete: 'email' },
        { name: 'city', label: 'Current city', type: 'text', required: true, placeholder: 'City' },
        {
          name: 'department',
          label: 'Department',
          type: 'select',
          required: true,
          prompt: 'Select department',
          options: [
            'Client Servicing',
            'Event Operations',
            'Creative and Design',
            'Sales and Business Development',
            'Digital Marketing',
            'Photography/Video',
            'Internship',
            'Freelance/Project-based',
            'Other',
          ],
        },
        {
          name: 'experience',
          label: 'Total experience',
          type: 'select',
          prompt: 'Select experience',
          options: ['Fresher', 'Less than 1 year', '1–3 years', '3–5 years', '5–8 years', '8+ years'],
        },
        { name: 'organisation', label: 'Current organisation', type: 'text', placeholder: 'If applicable' },
        { name: 'availability', label: 'Availability / notice period', type: 'text', placeholder: 'e.g. Immediate, 30 days' },
        { name: 'portfolio', label: 'LinkedIn / portfolio / showreel', type: 'url', wide: true, placeholder: 'https://' },
        {
          name: 'introduction',
          label: 'Short introduction',
          type: 'textarea',
          required: true,
          wide: true,
          placeholder: 'Tell us about your experience, strengths and the kind of opportunity you are looking for…',
        },
        { name: 'cv', label: 'Upload CV', type: 'file', required: true, wide: true, accept: '.pdf,.doc,.docx', hint: fileHint('PDF, DOC or DOCX') },
      ],
    },
  },
]

export const isPathId = (value: string | null): value is PathId =>
  value === 'project' || value === 'vendor' || value === 'career'
