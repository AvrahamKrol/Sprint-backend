import { logger } from '../../services/logger.service.js'
import { gigService } from './gig.service.js'

import { getRandomInt, makeLorem } from '../../services/util.service.js'

export async function getGigs(req, res) {
  try {
    const filterBy = {
      txt: req.query.txt || '',
      tag: req.query.tag || '',
      loggedinUserId: req.loggedinUser?._id,
      isOwner: req.query.isOwner === 'true',
      budget: req.query.budget,
      deliveryTime: req.query.deliveryTime,
      sortBy: req.query.sortBy || '',
    }

    // console.log('USER IMAGE:', loggedinUser.imgUrl)
    // console.log('LOGGED IN USER:', loggedinUser)
    const gigs = await gigService.query(filterBy)
    res.json(gigs)
  } catch (err) {
    console.error(err)
    logger.error('Failed to get gigs', err)
    res.status(400).send({ err: 'Failed to get gigs' })
  }
}

export async function getGigById(req, res) {
  try {
    const gigId = req.params.id
    const gig = await gigService.getById(gigId)
    res.json(gig)
  } catch (err) {
    logger.error('Failed to get gig', err)
    res.status(400).send({ err: 'Failed to get gig' })
  }
}

export async function addGig(req, res) {
  console.log('ADD GIG FUNCTION CALLED')
  const { loggedinUser, body } = req
  console.log('OWNER IMAGE:', loggedinUser.imgUrl)
  const gigToSave = {
    title: body.title,
    description: body.description,
    price: body.price,
    about: body.about || makeLorem(200),
    owner: {
      _id: loggedinUser._id,
      fullName: loggedinUser.fullName,
      imgUrl: loggedinUser.imgUrl || '',
      level: 'Top Rated',
      rate: getRandomInt(3, 5),
    },
    likedByUsers: [],
    imgUrls: [
      body.imgUrl ||
        'https://res.cloudinary.com/z6rg2bwn/image/upload/v1795425035/36f2c80749eb69bc80aca7bb9c76b41f8dc589cc.webp',
      'https://res.cloudinary.com/z6rg2bwn/image/upload/v1795244092/d387c66efa952c73c90213927c3383aeaf0f73a9.webp',
      'https://res.cloudinary.com/z6rg2bwn/image/upload/v1795239833/Dashboard100.webp',
    ],
    tags: body.tags || [],
    status: body.status,
    packages: _createPackages(body.price, body.description),
  }

  try {
    const addedGig = await gigService.add(gigToSave)
    res.json(addedGig)
  } catch (err) {
    logger.error('Failed to add gig', err)
    res.status(400).send({ err: 'Failed to add gig' })
  }
}

export async function updateGig(req, res) {
  const { loggedinUser, body: gig } = req
  const { _id: userId, isAdmin } = loggedinUser

  if (!isAdmin && gig.owner?._id !== userId) {
    res.status(403).send('Not your gig...')
    return
  }

  try {
    const updatedGig = await gigService.update(gig)
    res.json(updatedGig)
  } catch (err) {
    logger.error('Failed to update gig', err)
    res.status(400).send({ err: 'Failed to update gig' })
  }
}

export async function removeGig(req, res) {
  try {
    const gigId = req.params.id
    const removedId = await gigService.remove(gigId)

    res.send(removedId)
  } catch (err) {
    logger.error('Failed to remove gig', err)
    res.status(400).send({ err: 'Failed to remove gig' })
  }
}

export async function addGigMsg(req, res) {
  const { loggedinUser } = req

  try {
    const gigId = req.params.id
    const msg = {
      txt: req.body.txt,
      by: loggedinUser,
    }

    const savedMsg = await gigService.addGigMsg(gigId, msg)
    res.json(savedMsg)
  } catch (err) {
    logger.error('Failed to add gig msg', err)
    res.status(400).send({ err: 'Failed to add gig msg' })
  }
}

export async function removeGigMsg(req, res) {
  try {
    const { id: gigId, msgId } = req.params

    const removedId = await gigService.removeGigMsg(gigId, msgId)
    res.send(removedId)
  } catch (err) {
    logger.error('Failed to remove gig msg', err)
    res.status(400).send({ err: 'Failed to remove gig msg' })
  }
}

function _createPackages(price, description) {
  return [
    {
      type: 'basic',
      title: 'Basic',
      price,
      deliveryTime: getRandomInt(1, 3),
      revisions: getRandomInt(1, 2),
      description,
    },
    {
      type: 'standard',
      title: 'Standard',
      price: getRandomInt(price + 20, price + 50),
      deliveryTime: getRandomInt(3, 5),
      revisions: getRandomInt(2, 4),
      description,
    },
    {
      type: 'premium',
      title: 'Premium',
      price: getRandomInt(price + 50, price + 100),
      deliveryTime: getRandomInt(6, 8),
      revisions: getRandomInt(5, 7),
      description,
    },
  ]
}
