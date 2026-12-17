import Joi from 'joi'

const slugSchema = Joi.string().max(20).required().messages({
  'any.required': 'Slug is required',
  'string.max': 'Slug must not exceed 20 characters',
})

/** GET /api/files/:slug */
export const getFileMetaSchema = {
  params: Joi.object({
    slug: slugSchema,
  }),
}

export const listFilePageSchema = {
  query: Joi.object({
    projectId: Joi.string().hex().length(24).optional(),
    scope: Joi.string().valid('standalone', 'all').default('standalone'),
    page: Joi.number().integer().min(1).max(1000000).default(1),
    limit: Joi.number().integer().min(1).max(100).default(10),
    query: Joi.string().trim().max(200).allow('').default(''),
    type: Joi.string()
      .valid('all', 'json', 'text', 'markdown', 'html')
      .default('all'),
    sort: Joi.string().valid('recent', 'oldest', 'name').default('recent'),
    from: Joi.date().iso().optional(),
    to: Joi.date().iso().greater(Joi.ref('from')).optional(),
    labels: Joi.string()
      .pattern(/^[a-fA-F0-9]{24}(,[a-fA-F0-9]{24})*$/)
      .max(2499)
      .optional(),
  }),
}
