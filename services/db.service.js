import { MongoClient } from 'mongodb'

import { config } from '../config/index.js'
import { logger } from './logger.service.js'

export const dbService = { getCollection }

var dbConn = null

async function getCollection(collectionName) {
  try {
    const db = await _connect()
    console.log(await db.listCollections().toArray())
    const collection = await db.collection(collectionName)
    const docs = await collection.find({}).limit(3).toArray()

    console.log('Documents in MongoDB:', docs)

    return collection
    return collection
  } catch (err) {
    logger.error('Failed to get Mongo collection', err)
    throw err
  }
}

async function _connect() {
  if (dbConn) return dbConn

  try {
    const client = await MongoClient.connect(config.dbURL)
    console.log('MongoDB connected successfully!')
    return (dbConn = client.db(config.dbName))
  } catch (err) {
    logger.error('Cannot Connect to DB', err)
    throw err
  }
}
