import type { GameState, GameStatePlayer } from '../types'
import { describe, expect, it } from 'vitest'
import { readLobbyStep, readStartBlockers } from './lobby-status'

const TEAMS_RULES: GameState['rulesSettings'] = { attemptsCount: 3, difficulty: 'easy', minCardsPerClue: 2, spyRotation: false, playMode: 'teams' }
const COOP_RULES: GameState['rulesSettings'] = { ...TEAMS_RULES, playMode: 'coop', spyRotation: true }

function buildState(players: GameStatePlayer[], rulesSettings = TEAMS_RULES): GameState {
  return { status: 'LOBBY', players, currentRound: null, winningSide: null, isDraw: false, rulesSettings }
}

const redSpy: GameStatePlayer = { id: 'r1', name: 'Rita', side: 'red', isSpy: true }
const redAgent: GameStatePlayer = { id: 'r2', name: 'Rémi', side: 'red' }
const blueSpy: GameStatePlayer = { id: 'b1', name: 'Basile', side: 'blue', isSpy: true }
const blueAgent: GameStatePlayer = { id: 'b2', name: 'Bea', side: 'blue' }
const newcomer: GameStatePlayer = { id: 'n1', name: 'Nina', side: null }

describe('readStartBlockers', () => {
  it('names each team that is empty or has no spy', () => {
    expect(readStartBlockers(buildState([redAgent]))).toEqual([
      'L’équipe rouge n’a pas d’espion',
      'L’équipe bleue est vide',
    ])
  })

  it('is empty once both teams have a spy', () => {
    expect(readStartBlockers(buildState([redSpy, blueSpy]))).toEqual([])
  })

  it('asks coop for exactly two players and a spy', () => {
    expect(readStartBlockers(buildState([{ ...redAgent, side: 'coop' }], COOP_RULES))).toEqual([
      'Il manque un deuxième joueur',
      'Personne n’est espion pour le premier tour',
    ])
    expect(readStartBlockers(buildState([{ ...redSpy, side: 'coop' }, { ...blueAgent, side: 'coop' }], COOP_RULES))).toEqual([])
  })
})

describe('readLobbyStep', () => {
  it('asks a player without a team to pick one', () => {
    const state = buildState([redSpy, blueSpy, newcomer])
    expect(readLobbyStep({ gameState: state, currentPlayer: newcomer, isCreator: false })).toEqual({ tone: 'action', message: 'Choisissez votre équipe' })
  })

  it('invites a player to become spy when their team has none', () => {
    const state = buildState([redAgent, blueSpy])
    expect(readLobbyStep({ gameState: state, currentPlayer: redAgent, isCreator: false }).tone).toBe('action')
  })

  it('tells the host what is missing and the guests to wait', () => {
    const state = buildState([redSpy, redAgent])
    expect(readLobbyStep({ gameState: state, currentPlayer: redSpy, isCreator: true })).toEqual({ tone: 'waiting', message: 'L’équipe bleue est vide' })
    expect(readLobbyStep({ gameState: state, currentPlayer: redAgent, isCreator: false }).message).toBe('En attente des autres joueurs…')
  })

  it('signals when everything is ready', () => {
    const state = buildState([redSpy, blueSpy, blueAgent])
    expect(readLobbyStep({ gameState: state, currentPlayer: redSpy, isCreator: true }).tone).toBe('ready')
    expect(readLobbyStep({ gameState: state, currentPlayer: blueAgent, isCreator: false }).tone).toBe('ready')
  })
})
