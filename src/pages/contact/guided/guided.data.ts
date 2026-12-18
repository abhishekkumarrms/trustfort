import type { PathId } from '../contact.data'

/** What the visitor has typed or picked so far, by field name (files are left out). */
export type Answers = Record<string, string>

export interface Step {
  /** field names from `contact.data`, asked together on one screen */
  fields: string[]
  question: string | ((answers: Answers) => string)
  hint?: string
}

const firstName = (answers: Answers) => (answers.name || answers.contact || '').trim().split(/\s+/)[0] ?? ''

const reach: Step = {
  fields: ['email', 'phone'],
  question: (a) => (firstName(a) ? `How should we reach you, ${firstName(a)}?` : 'How should we reach you?'),
  hint: 'We only use these to reply to you.',
}

/** The opening question: the three ways to connect. */
export const opening = {
  question: 'What brings you to TrustFort?',
  hint: 'Pick one — we will ask only what that needs, one question at a time.',
}

/**
 * The questions for each path, in the order they are asked. Easy, low-commitment questions come first;
 * contact details come last, once the visitor has already told us something.
 */
export const steps: Record<PathId, Step[]> = {
  project: [
    { fields: ['type'], question: 'What are you planning?', hint: 'Pick the closest. We will take the detail from there.' },
    { fields: ['city'], question: 'Where will it happen?', hint: 'A city, or several locations.' },
    { fields: ['date'], question: 'Do you have a date in mind?', hint: 'A tentative date is fine. Skip if it is still open.' },
    { fields: ['budget'], question: 'What is the indicative budget?', hint: 'It helps us suggest the right scale.' },
    { fields: ['brief'], question: 'Tell us about the project.', hint: 'Objective, audience, scale and key deliverables.' },
    { fields: ['file'], question: 'Any brief or references to share?', hint: 'Optional. You can also send them later.' },
    { fields: ['name'], question: 'Who are we speaking with?' },
    {
      fields: ['company'],
      question: (a) => (firstName(a) ? `Thanks, ${firstName(a)}. Which company is this for?` : 'Which company is this for?'),
    },
    reach,
  ],
  vendor: [
    { fields: ['category'], question: 'What does your company do?', hint: 'Pick your primary category.' },
    { fields: ['company'], question: 'What is the company called?', hint: 'Its registered business name.' },
    { fields: ['contact'], question: 'Who should we speak to?' },
    { fields: ['city', 'coverage'], question: 'Where are you based, and where do you work?' },
    { fields: ['gst', 'udyam'], question: 'Your registration details.', hint: 'GST is required; Udyam / MSME if you have it.' },
    { fields: ['experience'], question: 'How long have you been in business?', hint: 'In years. Optional.' },
    { fields: ['capabilities'], question: 'What can you deliver?', hint: 'Services, equipment, capacity, team strength and notable projects.' },
    { fields: ['website'], question: 'Where can we see your work?', hint: 'A website or portfolio link. Optional.' },
    { fields: ['documents'], question: 'Share your company profile.', hint: 'Profile, GST, PAN and supporting documents. Optional.' },
    reach,
  ],
  career: [
    { fields: ['department'], question: 'Which team interests you?' },
    { fields: ['experience'], question: 'How much experience do you have?' },
    { fields: ['name'], question: 'What is your name?' },
    {
      fields: ['city'],
      question: (a) => (firstName(a) ? `Nice to meet you, ${firstName(a)}. Which city are you in?` : 'Which city are you in?'),
    },
    { fields: ['organisation', 'availability'], question: 'Where are you now, and when could you start?', hint: 'Both optional.' },
    { fields: ['portfolio'], question: 'Where can we see your work?', hint: 'LinkedIn, portfolio or showreel. Optional.' },
    { fields: ['introduction'], question: 'Tell us a little about yourself.', hint: 'Your experience, strengths and the opportunity you are looking for.' },
    { fields: ['cv'], question: 'Last thing — your CV.' },
    reach,
  ],
}

export const questionText = (step: Step, answers: Answers) =>
  typeof step.question === 'function' ? step.question(answers) : step.question
