const fields = {
  services: ['slug', 'title', 'shortDescription', 'longDescription', 'imageUrl', 'ctaLabel', 'sortOrder', 'isActive'],
  materials: ['slug', 'name', 'category', 'shortDescription', 'imageUrl', 'whatsappLabel', 'sortOrder', 'isActive'],
  gallery: ['imageUrl', 'category', 'caption', 'altText', 'isFeatured', 'isPublished', 'sortOrder'],
  courses: ['slug', 'title', 'subtitle', 'durationText', 'certificateText', 'description', 'learningPoints', 'audiencePoints', 'faqItems', 'ctaLabel', 'isActive'],
  settings: ['businessName', 'tagline', 'addressLines', 'phones', 'whatsappNumber', 'instagramHandle', 'instagramUrl', 'googleMapsUrl', 'heroImageUrl'],
};
export function invalid(message) { return Object.assign(new Error(message), { status: 422, code: 'VALIDATION_ERROR' }); }

export function validateFields(kind, body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw invalid('An object is required.');
  const result = {};
  for (const [key, value] of Object.entries(body)) {
    if (!fields[kind]?.includes(key)) throw invalid(`Unsupported field: ${key}`);
    if (['isActive', 'isPublished', 'isFeatured'].includes(key)) {
      if (![true, false, 0, 1].includes(value)) throw invalid(`${key} must be a boolean.`);
      result[key] = value ? 1 : 0;
    } else if (key === 'sortOrder') {
      const n = Number(value);
      if (!Number.isSafeInteger(n) || n < 0 || n > 100000) throw invalid('Invalid sort order.');
      result[key] = n;
    } else if (['addressLines', 'phones', 'learningPoints', 'audiencePoints'].includes(key)) {
      if (!Array.isArray(value) || value.length > 100 || value.some(v => typeof v !== 'string' || v.length > 1000)) throw invalid(`Invalid ${key}.`);
      result[key] = value;
    } else if (key === 'faqItems') {
      if (!Array.isArray(value) || value.length > 100 || value.some(v => !v || typeof v.question !== 'string' || typeof v.answer !== 'string' || v.question.length > 1000 || v.answer.length > 5000)) throw invalid('Invalid FAQ entries.');
      result[key] = value.map(({ question, answer }) => ({ question, answer }));
    } else {
      const optional = ['caption', 'longDescription', 'imageUrl'].includes(key);
      if (value === null && optional) { result[key] = null; continue; }
      if (typeof value !== 'string' || value.length > (['description', 'shortDescription', 'longDescription', 'subtitle', 'caption', 'altText'].includes(key) ? 10000 : key.endsWith('Url') ? 1000 : 240)) throw invalid(`Invalid ${key}.`);
      if (key === 'slug' && (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) || value.length > 160)) throw invalid('Use a lowercase slug with letters, numbers and hyphens.');
      if (key.endsWith('Url') && value && !(/^\/(?!\/)[^\s\\]*$/.test(value) || /^https:\/\/[^\s]+$/.test(value))) throw invalid(`${key} must be a relative path or HTTPS URL.`);
      result[key] = value;
    }
  }
  return result;
}

export function validateAdminBody(req, res, next) {
  try {
    const kind = req.path.split('/')[2];
    if (['POST', 'PATCH'].includes(req.method) && fields[kind]) req.body = validateFields(kind, req.body);
    if (/^\/admin\/[^/]+\/[^/]+$/.test(req.path) && !/^\d+$/.test(req.path.split('/')[3])) throw invalid('Invalid record ID.');
    next();
  } catch (error) { next(error); }
}
