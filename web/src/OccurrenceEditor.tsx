import { useForm } from 'react-hook-form'
import { Editor } from './LedgerForms'
import { errorMessage } from './ledger'
import { plans } from './planning'
import type { Occurrence } from './generated'

export function OccurrenceEditor({item, close}: {item: Occurrence, close: () => void}) {
  const [save] = plans.useEditOccurrenceMutation()
  const {register, handleSubmit, setError, formState: {errors, isSubmitting}} = useForm({
    defaultValues: { dueDate: item.dueDate, amount: item.amount.replace(/^-/, ''), skip: item.state === 'SKIPPED' },
  })
  const submit = handleSubmit(async ({amount, ...input}) => {
    try {
      await save({id: item.id, exceptionInput: {...input, amount: item.amount.startsWith('-') ? '-' + amount : amount, version: item.version}}).unwrap()
      close()
    } catch (error) {
      setError('root', {message: errorMessage(error)})
    }
  })
  return <Editor title="Change this date only" close={close}>
    <form onSubmit={submit}>
      <label>Due date<input type="date" required {...register('dueDate')} /></label>
      <label>Amount<input required pattern="[0-9]+([.][0-9]+)?" inputMode="decimal" {...register('amount')} /></label>
      <label className="check"><input type="checkbox" {...register('skip')} />Skip this occurrence</label>
      {errors.root && <p role="alert">{errors.root.message}</p>}
      <button className="solid" disabled={isSubmitting}>Save change</button>
    </form>
  </Editor>
}
