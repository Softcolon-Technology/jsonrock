import ShareLink, {
  IShareLink,
  JsonShareMode,
  ShareAccessType,
  ShareType,
} from '../models/share.model'
import { generateSlug } from '../utils/slug.utils'
import { createHash, timingSafeEqual } from 'crypto'
import { ModeEnum, AccessTypeEnum, ShareTypeEnum } from '../enums/enum'

interface CreateShareInput {
  createRequestId?: string
  schemaVersion?: number
  json?: string
  password?: string
  ciphertext?: string
  iv?: string
  salt?: string
  ownerKeyWrapped?: string | null
  mode?: JsonShareMode
  isPrivate: boolean
  accessType?: ShareAccessType
  previewOnly?: boolean
  type?: ShareType
  slug?: string
  ownerId?: string
  contentKeyWrapped?: string | null
  /** Library display title (max 100). */
  title?: string | null
  /** Project to attach to; null clears. Ignored on create unless set. */
  projectId?: string | null
}

export class ShareService {
  hashPassword(password: string): string {
    return createHash('sha256').update(password).digest('hex')
  }

  verifyLegacyPassword(record: IShareLink, password: string): boolean {
    if (!record.isPrivate || !record.passwordHash) return false

    const provided = this.hashPassword(password)
    const stored = record.passwordHash

    try {
      return timingSafeEqual(
        Buffer.from(provided, 'hex'),
        Buffer.from(stored, 'hex')
      )
    } catch {
      return false
    }
  }

  async createShareLink(input: CreateShareInput): Promise<IShareLink> {
    let slug = input.slug
    if (!slug) {
      slug = generateSlug()
      // Ensure uniqueness
      while (await ShareLink.findOne({ slug })) {
        slug = generateSlug()
      }
    }

    const title =
      typeof input.title === 'string' && input.title.trim()
        ? input.title.trim().slice(0, 100)
        : undefined

    const shareLink = new ShareLink({
      slug,
      ownerId: input.ownerId || undefined,
      schemaVersion: input.schemaVersion ?? 2,
      type: input.type || ShareTypeEnum.JSON,
      ciphertext: input.ciphertext || '',
      iv: input.iv || '',
      salt: input.salt || undefined,
      ownerKeyWrapped:
        input.isPrivate && input.ownerKeyWrapped
          ? input.ownerKeyWrapped
          : undefined,
      contentKeyWrapped: input.contentKeyWrapped || undefined,
      mode: input.mode || ModeEnum.FORMATTER,
      isPrivate: input.isPrivate,
      accessType: input.accessType || AccessTypeEnum.VIEWER,
      previewOnly: input.previewOnly === true,
      ...(title ? { title } : {}),
      ...(input.projectId ? { projectId: input.projectId } : {}),
      ...(input.createRequestId
        ? { createRequestId: input.createRequestId }
        : {}),
    })

    if (input.ownerId && input.createRequestId) {
      const fields: Record<string, unknown> = { ...shareLink.toObject() }
      delete fields._id
      delete fields.slug
      const filter = {
        ownerId: input.ownerId,
        createRequestId: input.createRequestId,
      }
      try {
        return (await ShareLink.findOneAndUpdate(
          filter,
          { $set: fields, $setOnInsert: { slug } },
          { upsert: true, new: true, runValidators: true }
        ))!
      } catch (error) {
        if ((error as { code?: number }).code !== 11000) throw error
        // A concurrent retry won the unique request-id insert. Reuse that file.
        const existing = await ShareLink.findOneAndUpdate(
          filter,
          { $set: fields },
          { new: true, runValidators: true }
        )
        if (!existing) throw error
        return existing
      }
    }
    return shareLink.save()
  }

  getShareLink(slug: string): Promise<IShareLink | null> {
    return ShareLink.findOne({ slug })
  }

  updateShareLink(
    slug: string,
    input: Partial<CreateShareInput>
  ): Promise<IShareLink | null> {
    const updateDoc: Record<string, unknown> = {
      mode: input.mode,
      isPrivate: input.isPrivate,
      accessType: input.accessType || AccessTypeEnum.VIEWER,
    }

    if (input.previewOnly !== undefined) {
      updateDoc.previewOnly = input.previewOnly === true
    }

    if (input.ownerId !== undefined) {
      updateDoc.ownerId = input.ownerId
    }

    if (input.schemaVersion !== undefined) {
      updateDoc.schemaVersion = input.schemaVersion
    }

    if (input.ciphertext !== undefined) {
      updateDoc.ciphertext = input.ciphertext
    }

    if (input.iv !== undefined) {
      updateDoc.iv = input.iv
    }

    if (input.salt !== undefined) {
      updateDoc.salt = input.salt
    }

    if (input.type) {
      updateDoc.type = input.type
    }

    if (input.contentKeyWrapped !== undefined) {
      updateDoc.contentKeyWrapped = input.contentKeyWrapped
    }

    if (input.title !== undefined) {
      const title =
        typeof input.title === 'string' ? input.title.trim().slice(0, 100) : ''
      updateDoc.title = title || null
    }

    // Public docs never keep an owner wrap; private docs update only when provided.
    if (input.isPrivate === false) {
      updateDoc.ownerKeyWrapped = null
    } else if (input.ownerKeyWrapped !== undefined) {
      updateDoc.ownerKeyWrapped = input.ownerKeyWrapped
    }

    // When upgrading/saving a document as schemaVersion 2 (E2EE), explicitly clear legacy plaintext & passwordHash
    if (
      input.schemaVersion === 2 ||
      (input.ciphertext && input.schemaVersion !== 1)
    ) {
      updateDoc.schemaVersion = 2
      updateDoc.json = null
      updateDoc.passwordHash = null
    }

    return ShareLink.findOneAndUpdate(
      { slug },
      { $set: updateDoc },
      { new: true }
    )
  }
}
