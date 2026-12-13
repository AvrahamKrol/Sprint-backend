import { ObjectId } from 'mongodb'

import { dbService } from '../../services/db.service.js'
import { logger } from '../../services/logger.service.js'

export const orderService = {
  query,
  getById,
  add,
  update,
}

async function query(loggedinUser) {
  try {
    const criteria = {
      $or: [
        { 'buyer.id': loggedinUser._id },
        { 'seller.id': loggedinUser._id },
      ],
    }

    const collection = await dbService.getCollection('order')
    return await collection.find(criteria).toArray()
  } catch (err) {
    logger.error('cannot find orders', err)
    throw err
  }
}

async function getById(orderId) {
  try {
    const _id =
      ObjectId.isValid(orderId) && orderId.length === 24
        ? ObjectId.createFromHexString(orderId)
        : orderId

    const collection = await dbService.getCollection('order')
    return await collection.findOne({ _id })
  } catch (err) {
    logger.error(`while finding order ${orderId}`, err)
    throw err
  }
}

async function add(order) {
  try {
    const collection = await dbService.getCollection('order')

    const orderToSave = {
      ...order,
      createdAt: Date.now(),
      status: 'Pending',
    }

    const result = await collection.insertOne(orderToSave)

    return {
      ...orderToSave,
      _id: result.insertedId,
    }
  } catch (err) {
    logger.error('cannot add order', err)
    throw err
  }
}

async function update(order) {
  try {
    const collection = await dbService.getCollection('order')

    const criteria = {
      _id:
        ObjectId.isValid(order._id) && order._id.length === 24
          ? ObjectId.createFromHexString(order._id)
          : order._id,
    }

    const orderToSave = {
      status: order.status,
    }

    const result = await collection.updateOne(criteria, {
      $set: orderToSave,
    })

    if (!result.matchedCount) {
      throw new Error('Order not found')
    }

    return { ...order, ...orderToSave }
  } catch (err) {
    logger.error(`cannot update order ${order._id}`, err)
    throw err
  }
}
