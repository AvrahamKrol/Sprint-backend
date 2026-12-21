import { logger } from '../../services/logger.service.js'
import { orderService } from './order.service.js'
import { gigService } from '../gig/gig.service.js'

export async function getOrders(req, res) {
  try {
    const orders = await orderService.query(req.loggedinUser)
    res.json(orders)
  } catch (err) {
    logger.error('Failed to get orders', err)
    res.status(400).send({ err: 'Failed to get orders' })
  }
}

export async function getOrderById(req, res) {
  try {
    const order = await orderService.getById(req.params.id)
    if (!order) return res.status(404).send({ err: 'Order not found' })

    res.json(order)
  } catch (err) {
    logger.error('Failed to get order', err)
    res.status(400).send({ err: 'Failed to get order' })
  }
}

export async function addOrder(req, res) {
  try {
    const gigId = req.body.gig?._id
    const gig = await gigService.getById(gigId)

    if (!gig) {
      return res.status(404).send({ err: 'Gig not found' })
    }

    if (gig.owner._id === req.loggedinUser._id) {
      return res.status(403).send({
        err: 'You cannot buy your own gig',
      })
    }

    const order = {
      ...req.body,
      seller: {
        id: gig.owner._id,
        fullName: gig.owner.fullName,
        imgUrl: gig.owner.imgUrl,
      },
      buyer: {
        id: req.loggedinUser._id,
        fullName: req.loggedinUser.fullName,
        imgUrl: req.loggedinUser.imgUrl,
      },
    }

    const addedOrder = await orderService.add(order)

    res.status(201).json(addedOrder)
  } catch (err) {
    logger.error('Failed to add order', err)
    res.status(400).send({ err: 'Failed to add order' })
  }
}

export async function updateOrder(req, res) {
  try {
    const order = {
      _id: req.params.id,
      status: req.body.status,
    }

    const updatedOrder = await orderService.update(order, req.loggedinUser)

    res.json(updatedOrder)
  } catch (err) {
    logger.error('Failed to update order', err)
    res.status(400).send({ err: 'Failed to update order' })
  }
}
