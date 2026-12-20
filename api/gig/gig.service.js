import { ObjectId } from 'mongodb'

import { logger } from '../../services/logger.service.js'
import { makeId } from '../../services/util.service.js'
import { dbService } from '../../services/db.service.js'
import { asyncLocalStorage } from '../../services/als.service.js'

const PAGE_SIZE = 3

export const gigService = {
  remove,
  query,
  getById,
  add,
  update,
  addGigMsg,
  removeGigMsg,
}

async function query(filterBy = {}) {
  try {
    const criteria = _buildCriteria(filterBy)
    const sort = _buildSort(filterBy)

    const collection = await dbService.getCollection('gig')
    const gigCursor = collection.find(criteria).sort(sort)

    if (filterBy.pageIdx !== undefined) {
      gigCursor.skip(filterBy.pageIdx * PAGE_SIZE).limit(PAGE_SIZE)
    }

    return await gigCursor.toArray()
  } catch (err) {
    logger.error('cannot find gigs', err)
    throw err
  }
}

async function getById(gigId) {
  try {
    const collection = await dbService.getCollection('gig')

    const criteria = _buildIdCriteria(gigId)

    const gig = await collection.findOne(criteria)

    if (!gig) return null

    return gig
  } catch (err) {
    logger.error(`while finding gig ${gigId}`, err)
    throw err
  }
}

async function remove(gigId) {
  const { loggedinUser } = asyncLocalStorage.getStore()
  const { _id: ownerId, isAdmin } = loggedinUser

  try {
    const criteria = _buildIdCriteria(gigId)

    if (!isAdmin) criteria['owner._id'] = ownerId

    const collection = await dbService.getCollection('gig')
    const res = await collection.deleteOne(criteria)

    if (res.deletedCount === 0) throw new Error('Not your gig')

    return gigId
  } catch (err) {
    logger.error(`cannot remove gig ${gigId}`, err)
    throw err
  }
}

async function add(gig) {
  try {
    const collection = await dbService.getCollection('gig')
    const result = await collection.insertOne(gig)

    return { ...gig, _id: result.insertedId }
  } catch (err) {
    logger.error('cannot insert gig', err)
    throw err
  }
}

async function update(gig) {
  try {
    const gigToSave = {
      title: gig.title,
      description: gig.description,
      about: gig.about,
      price: gig.price,
      imgUrls: gig.imgUrls,
      tags: gig.tags,
      packages: gig.packages,
      status: gig.status,
    }

    const criteria = _buildIdCriteria(gig._id)

    const collection = await dbService.getCollection('gig')
    const result = await collection.updateOne(criteria, {
      $set: gigToSave,
    })

    if (result.matchedCount === 0) {
      throw new Error('Gig not found')
    }

    return { ...gig, ...gigToSave }
  } catch (err) {
    logger.error(`cannot update gig ${gig._id}`, err)
    throw err
  }
}

async function addGigMsg(gigId, msg) {
  try {
    const criteria = _buildIdCriteria(gigId)
    msg.id = makeId()

    const collection = await dbService.getCollection('gig')
    await collection.updateOne(criteria, { $push: { msgs: msg } })

    return msg
  } catch (err) {
    logger.error(`cannot add gig msg ${gigId}`, err)
    throw err
  }
}

async function removeGigMsg(gigId, msgId) {
  try {
    const criteria = _buildIdCriteria(gigId)

    const collection = await dbService.getCollection('gig')
    await collection.updateOne(criteria, { $pull: { msgs: { id: msgId } } })

    return msgId
  } catch (err) {
    logger.error(`cannot remove gig msg ${gigId}`, err)
    throw err
  }
}

function _buildCriteria(filterBy) {
  const criteria = {}

  if (filterBy.txt) {
    const words = filterBy.txt.trim().toLowerCase().split(/\s+/)

    criteria.$and = words.map((word) => {
      const regex = {
        $regex: _escapeRegex(word),
        $options: 'i',
      }

      return {
        $or: [
          { title: regex },
          { 'owner.fullName': regex },
          { description: regex },
          { tags: regex },
        ],
      }
    })
  }

  if (filterBy.tag) {
    criteria.tags = { $in: [filterBy.tag] }
  }

  if (filterBy.budget) {
    if (filterBy.budget === 'under-50') criteria['price'] = { $lte: 50 }
    if (filterBy.budget === 'under-100')
      criteria['price'] = { $gt: 50, $lte: 100 }
    if (filterBy.budget === 'over-100') criteria['price'] = { $gt: 100 }
  }

  if (filterBy.deliveryTime) {
    if (filterBy.deliveryTime === 'express')
      criteria['packages.0.deliveryTime'] = { $lte: 1 }
    if (filterBy.deliveryTime === '3-days')
      criteria['packages.0.deliveryTime'] = { $gt: 1, $lte: 3 }
    if (filterBy.deliveryTime === '7-days')
      criteria['packages.0.deliveryTime'] = { $gt: 3, $lte: 7 }
    if (filterBy.deliveryTime === 'over-7-days')
      criteria['packages.0.deliveryTime'] = { $gt: 7 }
  }

  if (filterBy.isOwner && filterBy.loggedinUserId) {
    criteria['owner._id'] = filterBy.loggedinUserId
  }

  if (filterBy.budget && filterBy.budget !== 'all') {
    if (filterBy.budget === 'under-50') {
      criteria.price = { $lt: 50 }
    } else if (filterBy.budget === 'under-100') {
      criteria.price = { $gte: 50, $lt: 100 }
    } else if (filterBy.budget === 'over-100') {
      criteria.price = { $gte: 100 }
    }
  }

  if (filterBy.deliveryTime && filterBy.deliveryTime !== 'all') {
    let maxDays

    if (filterBy.deliveryTime === 'express') maxDays = 1
    else if (filterBy.deliveryTime === '3-days') maxDays = 3
    else if (filterBy.deliveryTime === '7-days') maxDays = 7

    if (maxDays) {
      criteria.packages = {
        $elemMatch: { deliveryTime: { $lte: maxDays } },
      }
    } else if (filterBy.deliveryTime === 'over-7-days') {
      criteria.packages = {
        $elemMatch: { deliveryTime: { $gt: 7 } },
      }
    }
  }

  return criteria
}

function _buildIdCriteria(id) {
  const _id =
    ObjectId.isValid(id) && id.length === 24
      ? ObjectId.createFromHexString(id)
      : id

  return { _id }
}

function _buildSort(filterBy) {
  if (filterBy.sortBy === 'new') {
    return { 'owner.rate': -1 }
  }

  if (filterBy.sortBy === 'high-to-low') {
    return { price: -1 }
  }

  if (filterBy.sortBy === 'low-to-high') {
    return { price: 1 }
  }

  if (!filterBy.sortField) return {}

  if (filterBy.sortBy === 'low-to-high') return { ['price']: 1 }
  if (filterBy.sortBy === 'high-to-low') return { ['price']: -1 }
  else return { ['owner.rate']: -1 }
}

function _escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}
